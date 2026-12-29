# Mise à jour automatique du VPS

État au 29 décembre 2026 :

- Lovable envoie les changements sur GitHub (branche `main`).
- GitHub fabrique l'image `legalisafrica/sankofaone:latest` et la dépose sur Docker Hub (`.github/workflows/docker-publish.yml` ; dernière image vue : 29 déc. 17:08 UTC).
- Il manque seulement au VPS de la reprendre. Aucun accès au VPS depuis Lovable : rien n'a été installé sur le serveur.

## À faire une seule fois sur le VPS

Remplacer `/opt/sankofa-one` par le dossier qui contient `docker-compose.yml`. Le compte utilisé doit avoir le droit de lancer Docker.

```sh
(crontab -l 2>/dev/null; echo '*/5 * * * * cd /opt/sankofa-one && docker compose pull -q && docker compose up -d') | crontab -
```

Toutes les 5 minutes, le VPS reprend la dernière image et ne redémarre le service que si elle a changé. Aucune clé n'est à donner à GitHub. Retour arrière : `crontab -e`, puis supprimer la ligne.

## Limite

`docker-compose.yml` ne fournit à la copie du VPS que l'adresse et le port : sans les secrets du serveur, ses paiements et ses dossiers ne fonctionnent pas. `sankofaone.com` est servi par Lovable et se met à jour avec « Publier ».
