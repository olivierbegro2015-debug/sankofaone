// SANKOFA ONE V5.4 — écran de secours hors connexion (aucune donnée en clair, aucun envoi).
// Même format que src/one/offlineVault.ts : IndexedDB « sankofa-offline-vault », PBKDF2-SHA256 + AES-GCM 256, AAD liée au compte.
(function () {
  'use strict';
  var DB = 'sankofa-offline-vault', TTL_DAYS = 30, MAX_OPS = 50, IDLE = 10 * 60000, HIDDEN = 60000, CHECK = 'sankofa-vault-check-v1';
  var FIELDS = { companyName: ['Nom de l’entreprise', 160], activity: ['Activité', 1000], address: ['Adresse', 300] };
  var LABELS = { LOCAL_DRAFT: 'Brouillon local', QUEUED: 'En attente de synchronisation', SYNC_CHECK: 'Vérification en cours', SYNCED: 'Enregistré sur le serveur', CONFLICT: 'Conflit à résoudre', UNKNOWN_RESULT: 'Résultat à vérifier', REJECTED: 'Refusé par le serveur', LOCKED: 'Verrouillé' };
  var enc = new TextEncoder(), dec = new TextDecoder();
  var state = document.getElementById('state'), content = document.getElementById('content');
  var session = null, idleTimer = null, hiddenTimer = null;

  function el(tag, attrs, kids) {
    var n = document.createElement(tag); attrs = attrs || {};
    Object.keys(attrs).forEach(function (k) { if (k === 'text') n.textContent = attrs[k]; else if (k === 'on') Object.keys(attrs.on).forEach(function (e) { n.addEventListener(e, attrs.on[e]); }); else n.setAttribute(k, attrs[k]); });
    (kids || []).forEach(function (c) { if (c) n.appendChild(c); }); return n;
  }
  function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); }
  function b64(u) { var s = ''; for (var i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s); }
  function unb64(s) { return Uint8Array.from(atob(s), function (c) { return c.charCodeAt(0); }); }
  function aad(uid, bid, res) { return enc.encode('sankofa-vault/v1|' + uid + '|' + bid + '|' + res); }
  function derive(pass, salt, it) {
    return crypto.subtle.importKey('raw', enc.encode(pass.normalize('NFC')), 'PBKDF2', false, ['deriveKey']).then(function (base) {
      return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: salt, iterations: it }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    });
  }
  function open(key, box, ad) { return crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(box.iv), additionalData: ad }, key, unb64(box.ct)).then(function (pt) { return JSON.parse(dec.decode(pt)); }); }
  function seal(key, data, ad) { var iv = crypto.getRandomValues(new Uint8Array(12)); return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv, additionalData: ad }, key, enc.encode(JSON.stringify(data))).then(function (ct) { return { iv: b64(iv), ct: b64(new Uint8Array(ct)) }; }); }
  function idb() {
    return new Promise(function (res, rej) {
      if (!window.indexedDB || !window.crypto || !crypto.subtle) return rej(new Error('unsupported'));
      var r = indexedDB.open(DB, 1);
      r.onupgradeneeded = function () { var d = r.result; if (!d.objectStoreNames.contains('vaults')) d.createObjectStore('vaults', { keyPath: 'userId' }); if (!d.objectStoreNames.contains('items')) d.createObjectStore('items', { keyPath: 'key' }).createIndex('byUser', 'userId'); };
      r.onsuccess = function () { res(r.result); }; r.onerror = function () { rej(r.error); };
    });
  }
  function getAll(store, index, key) { return idb().then(function (d) { return new Promise(function (res, rej) { var s = d.transaction(store, 'readonly').objectStore(store); var q = index ? s.index(index).getAll(key) : s.getAll(); q.onsuccess = function () { res(q.result); }; q.onerror = function () { rej(q.error); }; }); }); }
  function put(item) { return idb().then(function (d) { return new Promise(function (res, rej) { var t = d.transaction('items', 'readwrite'); t.objectStore('items').put(item); t.oncomplete = function () { res(); }; t.onerror = function () { rej(t.error); }; t.onabort = function () { rej(t.error); }; }); }); }

  function lock() { session = null; clearTimeout(idleTimer); clearTimeout(hiddenTimer); content.hidden = true; clear(content); start(); }
  function touch() { clearTimeout(idleTimer); idleTimer = setTimeout(lock, IDLE); }
  document.addEventListener('visibilitychange', function () { if (!session) return; if (document.visibilityState === 'hidden') hiddenTimer = setTimeout(lock, HIDDEN); else clearTimeout(hiddenTimer); });

  function msg(text, cls) { clear(state); state.appendChild(el('p', { text: text, class: cls || '' })); }
  function start() {
    getAll('vaults').then(function (vaults) {
      clear(state);
      if (!vaults.length) { msg('Le mode hors connexion n’est pas activé sur cet appareil. Une fois connecté, active-le dans Paramètres → Hors connexion.'); return; }
      var pick = el('select', { 'aria-label': 'Compte' });
      vaults.forEach(function (v, i) { pick.appendChild(el('option', { value: v.userId, text: 'Compte ' + (i + 1) + ' — coffre créé le ' + new Date(v.createdAt).toLocaleDateString('fr-FR') })); });
      var pass = el('input', { type: 'password', autocomplete: 'current-password', required: 'required' });
      var out = el('p', { class: 'off-error', role: 'alert' });
      var form = el('form', { on: { submit: function (e) {
        e.preventDefault(); out.textContent = '';
        var v = vaults.filter(function (x) { return x.userId === pick.value; })[0];
        derive(pass.value, unb64(v.salt), v.iterations).then(function (key) {
          return open(key, v.check, aad(v.userId, '-', 'check')).then(function (pt) { if (pt !== CHECK) throw new Error(); pass.value = ''; session = { userId: v.userId, key: key }; touch(); show(); });
        }).catch(function () { out.textContent = 'Phrase secrète incorrecte.'; });
      } } }, [el('h2', { text: 'Déverrouiller mon coffre' }), vaults.length > 1 ? el('label', {}, [document.createTextNode('Compte'), pick]) : null, el('label', {}, [document.createTextNode('Phrase secrète locale'), pass]), out, el('button', { class: 'off-btn primary', text: 'Déverrouiller' })]);
      state.appendChild(form);
    }).catch(function () { msg('Ce navigateur ne permet pas le coffre hors connexion.', 'off-error'); });
  }

  function loadAll() {
    var uid = session.userId, key = session.key;
    return getAll('items', 'byUser', uid).then(function (items) {
      var now = Date.now();
      var snapItem = items.filter(function (i) { return i.type === 'snapshot' && Date.parse(i.expiresAt) > now; })[0];
      var snap = snapItem ? open(key, snapItem, aad(uid, snapItem.businessId, 'snapshot:' + snapItem.id)).catch(function () { return null; }) : Promise.resolve(null);
      var ops = Promise.all(items.filter(function (i) { return i.type === 'op'; }).map(function (i) {
        return open(key, i, aad(uid, i.businessId, 'op:' + i.id)).then(function (op) { if (op.userId !== uid) return null; if (op.state === 'SYNC_CHECK') op.state = 'UNKNOWN_RESULT'; return op; }).catch(function () { return null; });
      })).then(function (l) { return l.filter(Boolean); });
      var carnets = Promise.all(items.filter(function (i) { return i.type === 'carnet'; }).map(function (i) { return open(key, i, aad(uid, i.businessId, 'carnet:' + i.id)).catch(function () { return null; }); })).then(function (l) { return l.filter(Boolean); });
      var copies = Promise.all(items.filter(function (i) { return i.type === 'carnetview' && Date.parse(i.expiresAt) > now; }).map(function (i) { return open(key, i, aad(uid, i.businessId, 'carnetview:' + i.id)).then(function (c) { return { businessId: i.businessId, copy: c }; }).catch(function () { return null; }); })).then(function (l) { return l.filter(Boolean); });
      return Promise.all([snap, ops, items.filter(function (i) { return i.type === 'census'; }).length, carnets, copies]);
    });
  }
  function saveDraft(rec, fields, ops) {
    var uid = session.userId, existing = ops.filter(function (o) { return o.entityId === rec.id && (o.state === 'QUEUED' || o.state === 'LOCAL_DRAFT'); })[0];
    if (!existing && ops.filter(function (o) { return o.state !== 'SYNCED'; }).length >= MAX_OPS) return Promise.reject(new Error('Trop de brouillons locaux : synchronise-les d’abord.'));
    var op = existing ? Object.assign({}, existing, { fields: Object.assign({}, existing.fields, fields), state: 'QUEUED' }) : { operationId: crypto.randomUUID(), userId: uid, businessId: rec.businessId, entity: 'formalization', entityId: rec.id, intent: 'PATCH_DRAFT_FIELDS', fields: fields, baseRevision: rec.revision, createdAt: new Date().toISOString(), state: 'QUEUED', draftTitle: rec.title };
    return seal(session.key, op, aad(uid, op.businessId, 'op:' + op.operationId)).then(function (box) {
      var d = new Date(); return put({ key: uid + ':op:' + op.operationId, userId: uid, businessId: op.businessId, type: 'op', id: op.operationId, iv: box.iv, ct: box.ct, state: 'QUEUED', updatedAt: d.toISOString(), expiresAt: new Date(d.getTime() + TTL_DAYS * 864e5).toISOString() });
    });
  }

  function show() {
    loadAll().then(function (r) {
      var snap = r[0], ops = r[1], census = r[2], carnets = r[3], copies = r[4]; touch();
      clear(state); state.appendChild(el('div', { class: 'off-row' }, [el('span', { class: 'off-badge', text: 'Coffre déverrouillé' }), el('button', { type: 'button', class: 'off-btn', text: 'Verrouiller', on: { click: lock } })]));
      clear(content); content.hidden = false;
      copies.forEach(function (entry) {
        var v = entry.copy.view, bid = entry.businessId, mine = carnets.filter(function (d) { return d.businessId === bid; });
        var business = snap && snap.businesses.filter(function (b) { return b.id === bid; })[0];
        var card = el('section', { class: 'off-card' }, [el('h2', { text: 'Mon carnet du jour' + (business ? ' — ' + business.name : '') }), el('p', { text: 'Chiffres confirmés le ' + new Date(entry.copy.savedAt).toLocaleString('fr-FR') + ' : caisse ' + v.state.balances.CASH.toLocaleString('fr-FR') + ' ' + v.currency + '. Les opérations en attente ne sont pas comptées.' })]);
        var list = el('ul', { class: 'off-list' }); mine.forEach(function (d) { list.appendChild(el('li', { text: (d.state === 'UNKNOWN_RESULT' || d.state === 'SYNC_CHECK' ? 'Envoi interrompu, peut-être déjà enregistrée' : 'En attente d’envoi') + ' · ' + d.input.kind + ' · ' + d.input.amount.toLocaleString('fr-FR') + ' ' + v.currency + ' · ' + d.input.opDate })); }); card.appendChild(list);
        if (v.canWrite) {
          var amount = el('input', { type: 'number', min: '1', max: '1000000000000', step: '1', required: 'required' });
          var received = el('input', { type: 'number', min: '0', step: '1' });
          var customer = el('input', { maxlength: '120' }), date = el('input', { type: 'date', required: 'required', max: new Date().toISOString().slice(0, 10) }), due = el('input', { type: 'date' });
          date.value = new Date().toISOString().slice(0, 10);
          var note = el('p', { role: 'alert' }), submit = el('button', { class: 'off-btn primary', text: 'Garder la vente sur ce téléphone' });
          var form = el('form', { on: { submit: function (e) {
            e.preventDefault(); note.textContent = ''; var sold = Number(amount.value), got = Number(received.value || 0), name = customer.value.trim();
            if (!Number.isSafeInteger(sold) || sold < 1 || sold > 1000000000000 || !Number.isSafeInteger(got) || got < 0 || got > sold) { note.textContent = 'Écris des montants entiers : le reçu ne peut pas dépasser la vente.'; return; }
            if (got < sold && name.length < 2) { note.textContent = 'Il reste à recevoir : écris le nom ou le contact du client.'; return; }
            if (due.value && (got >= sold || due.value < date.value)) { note.textContent = 'La date de paiement ne sert que pour une vente à crédit et doit suivre la date de vente.'; return; }
            if (v.state.closedThrough && date.value <= v.state.closedThrough) { note.textContent = 'Cette journée est clôturée. Choisis une date après.'; return; }
            if (mine.length >= 60) { note.textContent = 'Trop d’opérations gardées : envoie-les dès que le réseau revient.'; return; }
            var id = crypto.randomUUID(), at = new Date().toISOString(), input = { clientRef: id, kind: 'SALE', opDate: date.value, amount: sold, received: { CASH: got, MOBILE: 0, BANK: 0 }, customer: name, label: '' };
            if (due.value) input.dueDate = due.value;
            var draft = { id: id, userId: session.userId, businessId: bid, savedAt: at, updatedAt: at, state: 'QUEUED', input: input };
            submit.disabled = true;
            seal(session.key, draft, aad(session.userId, bid, 'carnet:' + id)).then(function (box) { return put({ key: draft.userId + ':carnet:' + id, userId: draft.userId, businessId: bid, type: 'carnet', id: id, iv: box.iv, ct: box.ct, state: 'QUEUED', updatedAt: at, expiresAt: new Date(Date.now() + TTL_DAYS * 864e5).toISOString() }); }).then(show).catch(function () { submit.disabled = false; note.textContent = 'Ce téléphone n’a pas pu garder la vente. Ta saisie reste à l’écran.'; });
          } } });
          [[ 'Montant de la vente', amount ], [ 'Reçu en espèces', received ], [ 'Client (si crédit)', customer ], [ 'Date de vente', date ], [ 'Quand doit-il te payer ? (facultatif)', due ]].forEach(function (pair) { form.appendChild(el('label', {}, [document.createTextNode(pair[0]), pair[1]])); });
          form.appendChild(note); form.appendChild(submit); card.appendChild(form);
        }
        card.appendChild(el('p', { text: (mine.some(function (d) { return d.state === 'UNKNOWN_RESULT' || d.state === 'SYNC_CHECK'; }) ? 'Chiffré sur ce téléphone. Un envoi interrompu est peut-être déjà dans le carnet : ne le ressaisis pas. Au retour du réseau, ouvre Gérer → Mon carnet du jour → Envoyer maintenant. Photos, clôture et annulation attendent Internet.' : 'Chiffré sur ce téléphone, pas encore dans le carnet. Au retour du réseau, ouvre Gérer → Mon carnet du jour → Envoyer maintenant. Photos, clôture et annulation attendent Internet.') })); content.appendChild(card);
      });
      if (carnets.length && !copies.length) content.appendChild(el('section', { class: 'off-card' }, [el('h2', { text: 'Mon carnet du jour' }), el('p', { text: carnets.length + ' opération(s) gardée(s) sur cet appareil. Ouvre ton carnet une fois connecté pour les envoyer.' })]));
      if (census) content.appendChild(el('section', { class: 'off-card' }, [el('h2', { text: 'Guichet numérique' }), el('p', { text: census + ' recensement(s) gardé(s) sur cet appareil, chiffré(s). Ouvre le guichet une fois connecté pour les envoyer.' })]));
      if (!snap) { content.appendChild(el('section', { class: 'off-card' }, [el('p', { text: 'Aucune copie locale de ton espace. Elle sera créée à ta prochaine connexion.' })])); }
      else {
        var list = el('ul', { class: 'off-list' });
        snap.businesses.forEach(function (b) { list.appendChild(el('li', {}, [el('strong', { text: b.name }), el('span', { text: ' · ' + b.legalForm + ' · ' + b.country })])); });
        content.appendChild(el('section', { class: 'off-card' }, [el('h2', { text: 'Mes entreprises (copie du ' + new Date(snap.savedAt).toLocaleString('fr-FR') + ')' }), list]));
        snap.drafts.forEach(function (rec) {
          var op = ops.filter(function (o) { return o.entityId === rec.id && o.state !== 'SYNCED'; })[0];
          var card = el('section', { class: 'off-card' }, [el('h2', { text: rec.title }), el('p', {}, [el('span', { class: 'off-badge', text: op ? LABELS[op.state] || op.state : 'Copie serveur' })])]);
          if (rec.status === 'DRAFT' && (!op || op.state === 'QUEUED' || op.state === 'LOCAL_DRAFT')) {
            var inputs = {}, base = Object.assign({}, rec.fields || {}, op ? op.fields : {});
            var note = el('p', { role: 'status' });
            var f = el('form', { on: { submit: function (e) {
              e.preventDefault(); var fields = {};
              Object.keys(FIELDS).forEach(function (k) { var v = inputs[k].value.trim().slice(0, FIELDS[k][1]); if (v) fields[k] = v; });
              saveDraft(rec, fields, ops).then(function () { show(); }).catch(function (err) { note.className = 'off-error'; note.textContent = err.message || 'Enregistrement impossible (stockage plein ?). Ta version précédente est conservée.'; });
            } } });
            Object.keys(FIELDS).forEach(function (k) { var i = el(k === 'activity' ? 'textarea' : 'input', { maxlength: String(FIELDS[k][1]) }); i.value = base[k] || ''; inputs[k] = i; f.appendChild(el('label', {}, [document.createTextNode(FIELDS[k][0]), i])); });
            f.appendChild(note); f.appendChild(el('button', { class: 'off-btn primary', text: 'Enregistrer sur cet appareil (chiffré, non transmis)' }));
            card.appendChild(f);
          } else if (op) card.appendChild(el('p', { text: 'Reconnecte-toi puis ouvre Paramètres → Hors connexion pour traiter ce brouillon.' }));
          content.appendChild(card);
        });
      }
    }).catch(function () { lock(); });
  }

  document.getElementById('retry').addEventListener('click', function () { if (navigator.onLine) location.reload(); else msg('Toujours hors connexion. Réessaie dès que le réseau revient.', 'off-error'); });
  window.addEventListener('online', function () { var p = document.getElementById('retry'); p.textContent = 'Connexion retrouvée : revenir à SANKOFA ONE'; });
  start();
})();
