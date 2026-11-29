# Diagnostic SSH — lecture seule

## Ce qui est confirmé
- Le serveur présente l’empreinte hôte fournie depuis la console Hostinger.
- La clé dédiée est lisible et identique à la clé publique fournie : **SHA256:m3mSy0ZRrJKlgA22RZaPawxcfF0ayZoM20+SFicu3NM**.
- Le serveur reçoit cette clé, mais ne l’accepte pas pour `sankofa-deploy`. Aucun mot de passe n’a été utilisé et aucune commande distante n’a été exécutée.
- Ce refus ne permet pas, à lui seul, de distinguer un compte absent, une clé absente/mal installée, des droits incorrects ou une restriction SSH.

## Contrôles à lancer dans la console Hostinger existante
Ces commandes lisent uniquement des informations ; elles ne créent ni compte ni fichier et ne modifient aucun service. Ne transmets jamais de clé privée ou de mot de passe.

### 1. Existence du compte et terminal autorisé
```bash
getent passwd sankofa-deploy | awk -F: '{ print "Compte=" $1, "Dossier=" $6, "Terminal=" $7 }'
passwd -S sankofa-deploy
```
Une absence de résultat de `getent` indique que ce compte n’est pas trouvé. Un terminal `nologin` ou `false` est un point à examiner. Le statut de mot de passe verrouillé ne prouve pas à lui seul que les clés SSH sont interdites : cela dépend des règles du serveur.

### 2. Droits du chemin et empreintes des clés autorisées
```bash
home=$(getent passwd sankofa-deploy | cut -d: -f6)
if [ -n "$home" ]; then
  namei -l "$home/.ssh/authorized_keys"
  if [ -r "$home/.ssh/authorized_keys" ]; then
    ssh-keygen -lf "$home/.ssh/authorized_keys" -E sha256
  fi
fi
```
Chercher l’empreinte dédiée ci-dessus. Si elle manque, la clé n’est pas dans ce fichier. Un chemin absent ou des répertoires/fichiers modifiables par d’autres utilisateurs peuvent expliquer un refus. SSH peut aussi utiliser un autre emplacement : ne change rien avant de vérifier les règles.

### 3. Motif enregistré et règles SSH générales
```bash
journalctl -u ssh -u sshd --since '10 minutes ago' --no-pager | grep -F 'sankofa-deploy' | tail -20
sshd -T | grep -E '^(pubkeyauthentication|authorizedkeysfile|authorizedkeyscommand|strictmodes|allowusers|denyusers|allowgroups|denygroups|authenticationmethods|usepam) '
```
Le journal peut préciser « Invalid user », une restriction de compte ou un refus de clé. Les règles affichées sont générales : des blocs `Match` peuvent modifier le résultat pour ce compte ou l’adresse du client. Un journal vide n’établit pas l’absence de refus.

Copier uniquement ces résultats, pas le contenu des fichiers de clés ni la configuration complète. Aucun `chmod`, `chown`, ajout de clé, redémarrage SSH ou changement de mot de passe à ce stade.