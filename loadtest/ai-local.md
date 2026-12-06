# Résistance locale du service IA

Commande : `bunx vitest run src/test/ai-large-inputs.test.ts src/test/ai-memory-pressure.test.ts --maxWorkers=2`

- Vrais validateurs Djeli/OCR/voix et orchestrateur Djeli avec dépendances injectées (modèle, quota et trace locaux). Pour les images : validation et sérialisation JSON locales, sans exécuter le traitement OCR distant. Aucun crédit, compte réel ou appel au site publié.
- 64 conversations de 160 000 caractères, par groupes de 8 ; 12 images base64 de 7 000 000 caractères, par groupes de 2.
- 100 tentatives par entrée hors limite ou malformée : rejet par le validateur avant la fonction de traitement témoin.
- Régression de la dépendance `ws` résolue depuis le SDK IA : 24 connexions locales, 24 000 pings, écrivain ralenti dans les deux directions, puis envoi sain de 1 Mio et ping/pong.
- Transport isolé : tas JavaScript plafonné à 96 Mio, croissance RSS < 48 Mio, RSS restant après nettoyage et GC < 32 Mio, file pong < 64 Kio. Délai de sécurité de 20 secondes pour tuer uniquement le processus local en cas de blocage.
- Traitement des grandes entrées : croissance RSS échantillonnée < 96 Mio. Images : collecte mémoire explicite avant l’essai et après chaque groupe, RSS restant < 48 Mio. Cela vérifie les références retenues indépendamment du rythme du ramasse-miettes de l’outil de test ; ces collectes ne sont pas ajoutées à l’application. Seuils de régression locaux, pas une garantie de consommation en hébergement.

Ces essais ne mesurent ni l’inférence distante, ni les limites mémoire du site hébergé, ni une charge de 1 000 clients réels. Le remplacement de l’authentification ne teste pas les droits d’accès. Le ralentissement WebSocket est provoqué par le cork du socket réel pour rendre la saturation reproductible.