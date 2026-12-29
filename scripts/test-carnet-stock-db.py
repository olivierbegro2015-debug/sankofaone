"""Exercise the actual migration in an isolated local PostgreSQL, never Lovable Cloud.
Usage: python3 scripts/test-carnet-stock-db.py (local server on /tmp/stock-db, port 55439).
"""
import subprocess, pathlib, concurrent.futures, json
ROOT=pathlib.Path(__file__).resolve().parent.parent
BASE=['psql','-h','/tmp/stock-db','-p','55439','-U','stocktest','-d','postgres','-X','-v','ON_ERROR_STOP=1','-Atq']
def sql(q,ok=True):
 p=subprocess.run(BASE+['-c',q],capture_output=True,text=True)
 if ok and p.returncode: raise RuntimeError(p.stderr)
 if not ok and p.returncode==0: raise AssertionError('Expected refusal')
 return p.stdout.strip()
name='stock_drill_'+str(__import__('os').getpid())
sql('CREATE DATABASE '+name); BASE[BASE.index('-d')+1]=name
sql("DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon; END IF; IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated; END IF; IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='service_role') THEN CREATE ROLE service_role; END IF; END $$; CREATE TABLE businesses(id uuid primary key); CREATE TABLE records(id uuid primary key,business_id uuid not null references businesses(id),kind text,title text,status text,data jsonb,updated_at timestamptz); CREATE FUNCTION block_change() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'immutable'; END $$;")
for f in ['drizzle/migrations/0151_carnet_ops.sql','drizzle/migrations/0156_carnet_ops_due_date.sql','drizzle/migrations/0158_carnet_automatic_stock.sql']:
 sql((ROOT/f).read_text())
B='11111111-1111-4111-8111-111111111111';B2='22222222-2222-4222-8222-222222222222';I='33333333-3333-4333-8333-333333333333';I2='44444444-4444-4444-8444-444444444444'
sql(f"INSERT INTO businesses VALUES('{B}'),('{B2}'); INSERT INTO records VALUES('{I}','{B}','registry','Pagne','OPEN','{{\"entryType\":\"STOCK\",\"stockQty\":10}}',now()),('{I2}','{B2}','registry','Autre','OPEN','{{\"entryType\":\"STOCK\",\"stockQty\":99}}',now());")
def sale(ref,qty,item=I,bid=B,seq=None,ok=True):
 seq=seq or f"(SELECT coalesce(max(seq),0)+1 FROM carnet_ops WHERE business_id='{bid}')"
 return sql(f"INSERT INTO carnet_ops(business_id,seq,client_ref,payload_hash,kind,op_date,currency,amount,received,rules_version,author_id,author_name,stock_id,stock_quantity) VALUES('{bid}',{seq},'{ref}',repeat('a',64),'SALE','2026-12-29','XOF',5000,'{{\"CASH\":5000}}','test','{B}','Test','{item}',{qty}) RETURNING id;",ok)
def have(item=I):return int(sql(f"SELECT data->>'stockQty' FROM records WHERE id='{item}'"))
one=sale('sale-stock-1',3);assert have()==7
sql(f"INSERT INTO carnet_ops SELECT * FROM carnet_ops WHERE id='{one}'",False);assert have()==7
sale('sale-stock-1',3,ok=False);assert have()==7
sale('sale-stock-cross',1,I2,ok=False);assert have()==7 and have(I2)==99
sale('sale-stock-invalid',0,ok=False);assert have()==7
print('normal sale, duplicate rollback, cross-business refusal, quantity validation: OK')
two=sale('sale-stock-2',9);assert have()==0
assert sql(f"SELECT stock_before||','||stock_after||','||stock_warning FROM carnet_ops WHERE id='{two}'")=='7,0,true'
def cancel(ref,target,ok=True):
 return sql(f"INSERT INTO carnet_ops(business_id,seq,client_ref,payload_hash,kind,op_date,currency,amount,cancels_id,reason,rules_version,author_id,author_name) VALUES('{B}',(SELECT max(seq)+1 FROM carnet_ops WHERE business_id='{B}'),'{ref}',repeat('b',64),'CANCEL','2026-12-29','XOF',0,'{target}','Erreur','test','{B}','Test') RETURNING id",ok)
cancel('cancel-stock-2',two);assert have()==7
cancel('cancel-stock-duplicate',two,False);assert have()==7
cancel('cancel-stock-1',one);assert have()==10
print('oversale sets zero + warning, cancellation restores actual debit once: OK')
def parallel_sale(n):
 for attempt in range(4):
  try:return sale('sale-parallel-'+str(n),3)
  except RuntimeError as e:
   if 'duplicate key' not in str(e):raise
 raise AssertionError('retry exhausted')
with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:list(pool.map(parallel_sale,[1,2]))
assert have()==4
assert int(sql("SELECT count(*) FROM carnet_ops WHERE client_ref LIKE 'sale-parallel-%'"))==2
print('two simultaneous sales with sequence retry: 10 - 3 - 3 = 4, OK')
assert sql("SELECT has_table_privilege('anon','carnet_ops','SELECT')||','||has_table_privilege('authenticated','carnet_ops','INSERT')")=='false,false'
print('no anonymous reads or signed-in direct writes: OK')
