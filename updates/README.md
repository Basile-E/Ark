# Mises à jour du serveur

La branche main contient le [manifeste stable Windows x64](channels/stable/windows-x64.json). Chaque dossier releases/VERSION conserve une copie du manifeste, les notes et SHA256SUMS. Le ZIP du serveur et du client est un fichier joint à la release GitHub correspondante. Le champ asset désigne son nom exact, y compris pour les anciennes versions.

## Installation en 0.5

Se connecter à GitHub avec un compte ayant accès à Basile-E/Ark. Télécharger le ZIP et comparer son empreinte avec SHA256SUMS, par exemple avec Get-FileHash sous PowerShell. Le bouton « Mettre à jour le serveur » prépare un ZIP local plus récent, puis le changement de version reste manuel. Pour passer de 0.4 à 0.5, extraire le ZIP dans un nouveau dossier et ouvrir le nouvel EXE.

## Préparation de la lecture réseau

Le dépôt est privé. Un futur client devra récupérer le manifeste et les fichiers via un accès GitHub autorisé. Aucun jeton de publication ne doit être livré avec le logiciel. Comparer les versions numériques, contrôler la plateforme, la taille et le SHA-256 avant la préparation. L’empreinte seule ne prouve pas l’origine du paquet. Prévoir une signature avant d’automatiser l’installation. Ne jamais modifier les fichiers d’une release déjà distribuée.

## Publier une version terminée

1. Mettre à jour les versions du serveur, du launcher et du packager. Construire le ZIP Windows avec server/pack.py, puis tester le paquet.
2. Ajouter les notes dans updates/releases/VERSION/notes.md. Lancer `python3 scripts/manifest.py CHEMIN_DU_ZIP`. Vérifier les changements apportés aux manifestes.
3. Sur main, tester, contrôler les fichiers suivis et créer le commit. Lancer `python3 scripts/publish.py CHEMIN_DU_ZIP` avec Git, SSH et GitHub CLI authentifiés. La commande pousse main et le tag, puis crée une release avec les fichiers.
4. Vérifier la version, les fichiers et leurs empreintes sur GitHub. Si une publication est interrompue, reprendre le brouillon existant sans forcer le tag.
