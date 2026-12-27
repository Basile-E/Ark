## Ark 0.7.3

**Mac Apple Silicon** — télécharge Ark-0.7.3-macOS-arm64.zip, décompresse le ZIP et ouvre Ark.app. Signature locale sans notarisation Apple. macOS peut bloquer la première ouverture.

**Windows x64** — utilise la mise à jour d’Ark Server ou télécharge Ark-0.7.3-Windows-x64.zip. Lance Ark.exe pour le client et Ark Server.exe pour le serveur.

Dans le client, **Mises à jour** recherche la dernière version stable sur GitHub, vérifie le téléchargement et prépare une copie dans un dossier portant le numéro de version. Ferme ensuite Ark et ouvre la nouvelle copie.

## Envoyer un jeu

1. Dans Ark Server, clique sur **Recevoir ici** sur une bibliothèque dédiée. La réception est désactivée par défaut. Une seule bibliothèque peut recevoir des envois.
2. Connecte Ark au serveur et clique sur **Envoyer au serveur**. Choisis un fichier ou un dossier complet puis confirme l’envoi.
3. Après la vérification SHA-256 et le scan automatique, recharge le catalogue. Le partage reste manuel sauf si tu as activé **Tout partager**.

Toute personne disposant de la clé peut déposer des fichiers quand la réception est active. Utilise uniquement un réseau privé de confiance, car le transport HTTP est en clair. Un seul envoi à la fois, sans écrasement ni exécution automatique. Les liens symboliques et les dossiers vides ne sont pas transférés. En cas d’interruption, relance l’envoi.
