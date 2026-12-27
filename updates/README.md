# Mises à jour du serveur

La branche main contient le [manifeste stable Windows x64](channels/stable/windows-x64.json). Chaque dossier releases/VERSION conserve une copie du manifeste, les notes et SHA256SUMS. Le ZIP du serveur et du client est un fichier joint à la release GitHub correspondante. Le champ asset désigne son nom exact, y compris pour les anciennes versions.

## Installation depuis GameHub 0.5

Extraire la version 0.6 dans un nouveau dossier, puis ouvrir Ark Server.exe et Ark.exe. Le programme de mise à jour 0.5 vérifiait les anciens noms de fichiers.

## Mises à jour à partir de la version 0.6.1

Depuis la version 0.6.0, télécharger le ZIP 0.6.1 puis choisir « Mises à jour » et « Choisir un ZIP local ». Dès la version 0.6.1, cliquer sur « Vérifier sur GitHub » pour consulter la dernière version stable publique sans jeton GitHub. La clé du réseau local reste nécessaire pour connecter Ark à Ark Server. Le téléchargement direct compare le tag, la plateforme, la taille et le SHA-256. L’application prépare les fichiers dans un nouveau dossier, sans exécution automatique.

Pour passer par le navigateur, utiliser Voir les versions, vérifier l’empreinte du ZIP avec Get-FileHash et SHA256SUMS, puis Choisir un ZIP local. L’empreinte seule ne prouve pas l’origine du paquet. Le ZIP local ne fait pas l’objet de la comparaison automatique avec GitHub. Les versions restent non signées.

## Publier une version terminée

1. Mettre à jour les versions du serveur, du launcher et du packager. Construire le ZIP Windows avec server/pack.py, puis tester le paquet.
2. Ajouter les notes dans updates/releases/VERSION/notes.md. Lancer `python3 scripts/manifest.py CHEMIN_DU_ZIP`. Vérifier les changements apportés aux manifestes.
3. Sur main, tester, contrôler les fichiers suivis et créer le commit. Lancer `python3 scripts/publish.py CHEMIN_DU_ZIP` avec Git, SSH et GitHub CLI authentifiés. La commande pousse main et le tag, puis crée une release avec les fichiers.
4. Vérifier la version, les fichiers et leurs empreintes sur GitHub. Si une publication est interrompue, reprendre le brouillon existant sans forcer le tag.

Pour inclure le client macOS, sur un Mac Apple Silicon, exécuter `npm ci --prefix hub` puis `python3 scripts/pack-mac.py ../Ark-VERSION-macOS-arm64.zip` en remplaçant VERSION. Passer ce ZIP en second argument après le ZIP Windows à manifest.py et publish.py.
