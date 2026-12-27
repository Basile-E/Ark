# Ark Server et Ark

[Roadmap et suivi des versions](roadmap.md) · [Télécharger Ark](https://github.com/Basile-E/Ark/releases/latest)

Serveur et launcher personnels pour distribuer des jeux depuis une bibliothèque locale ou un NAS. Sous Windows, lancer **Ark Server.exe** pour héberger les jeux et **Ark.exe** pour jouer. Les dossiers de profil GameHub sont conservés.

Sur Mac Apple Silicon, télécharge le ZIP macOS arm64 dans les versions GitHub, décompresse-le puis glisse **Ark.app** dans Applications. Electron est intégré. La signature est locale, sans notarisation Apple. Le ZIP « Source code » est destiné au développement.

Pour parcourir les fichiers non reconnus, active **Tout partager** sur un dossier de jeux dédié dans Ark Server. Recharge le catalogue dans Ark et ouvre **Tout**. Tous les détenteurs de la clé ont alors accès aux fichiers indexés et aux futurs ajouts après analyse. Utilise un réseau privé de confiance.

[Versions Mac et Windows](https://github.com/Basile-E/Ark/releases) · [Guide du serveur et du launcher](server/Guide.txt) · [Mises à jour](updates/README.md)

## Envoi de jeux et mises à jour

Dans Ark Server, active **Recevoir ici** sur une bibliothèque dédiée. La réception autorise tous les détenteurs de la clé à déposer des fichiers. Dans Ark, utilise **Envoyer au serveur** pour transférer un dossier ou un fichier. Laisse les deux applications ouvertes pendant le transfert. Le serveur vérifie les fichiers avant de relancer le scan. Active **Tout partager** uniquement si les nouveaux dépôts doivent être téléchargeables automatiquement.

Dans Ark sur Mac Apple Silicon ou Windows x64, clique sur **Mises à jour** pour vérifier la dernière version GitHub et la préparer dans un nouveau dossier. Ferme ensuite l’ancienne version et ouvre la nouvelle.

## Interface depuis la version 0.8

La navigation flottante donne accès à l’accueil, à la découverte Steam, aux jeux locaux et distants, aux téléchargements, aux sections Émulation et Recompilation et aux paramètres. Utilise Ctrl+K ou Cmd+K pour rechercher un jeu. Les favoris et les sections des jeux du serveur sont communs aux utilisateurs de sa clé. Les sauvegardes restent locales.

Pour déposer directement un fichier sur le NAS, active **Recevoir ici**, puis saisis un lien HTTPS direct public dans **Téléchargements** et confirme sur le serveur. Seuls les liens sans paramètres ni redirection sont acceptés. Choisis une source de confiance. Les jeux de la bibliothèque de réception peuvent devenir accessibles à tous les détenteurs de la clé si **Tout partager** est actif.

Les palettes et transitions de `hub/themes.css` proviennent de [Ascendara](https://github.com/Ascendara/ascendara/tree/857a7f8377499a9adc1ff10ccb839fd54ddd8dbb) (tagoWorks, [licence MIT](LICENSE)). Le dock et les vues ont été adaptés aux services d’Ark.

## Organisation

- `server/` contient le serveur Electron, le scanner, l’API et la préparation des mises à jour.
- `hub/` contient le launcher, le gestionnaire de transferts et la bibliothèque.
- `electron/modules/downloads/` contient le module de transfert réutilisé depuis [Ascendara](https://github.com/Ascendara/ascendara/tree/857a7f8377499a9adc1ff10ccb839fd54ddd8dbb). La licence MIT de ce composant est conservée dans [LICENSE-Ascendara.txt](LICENSE-Ascendara.txt).
- `updates/` contient les manifestes, empreintes et notes par version. Les ZIP sont hébergés dans GitHub Releases.

## Développement

Avec Node 24, npm et Python 3, depuis la racine du dépôt, sous macOS ou Linux :

```sh
npm ci --prefix hub
node --test --test-timeout=20000 server/*.test.cjs hub/*.test.cjs tests/privateSourceShared.test.cjs
hub/node_modules/.bin/electron server
# Dans un second terminal
hub/node_modules/.bin/electron hub
```

Sous Windows, utiliser les fichiers de la version portable après extraction complète. Le serveur utilise HTTP sur un réseau privé de confiance. Les identifiants et les jeux restent hors du dépôt.

## Découverte de jeux dans Ark Server

Le serveur utilise les fichiers de la bibliothèque, les manifestes locaux et les noms des programmes pour préparer le catalogue. « À vérifier » regroupe les résultats ambigus. « Associer un EXE » permet de définir un dossier de jeu et son programme principal. Les archives 7z et RAR nécessitent 7-Zip sur le serveur pour être inspectées. Les corrections locales et les autorisations de partage sont enregistrées séparément.

Les scénarios de découverte sont couverts par [les tests du scanner](server/scanner.test.cjs) et [les tests de découverte](server/discovery.test.cjs). Ils utilisent des fichiers factices et ne lancent aucun jeu.

## Composants React d’Ascendara

Le dossier [interface](interface) reprend des composants et des extraits de [la version 12.4.2 d’Ascendara](https://github.com/Ascendara/ascendara/tree/857a7f8377499a9adc1ff10ccb839fd54ddd8dbb/src) sous [licence MIT](LICENSE-Ascendara.txt), © 2026 tagoWorks.

- Navigation et cartes — `components/Navigation.jsx`, `lib/navigationGeometry.js`, `components/HomeGameCard.jsx` et les primitives de `components/ui`.
- Accueil et raccourcis — extraits de `pages/Home.jsx` adaptés dans Home et QuickAccess.
- Thèmes et téléchargements — extraits de `pages/Settings.jsx` et `pages/Downloads.jsx` dans ThemeButton et DownloadCard. L’en-tête des fiches reprend `components/download/DownloadHero.jsx`.

[entry.jsx](interface/entry.jsx) relie les composants aux données et aux commandes d’Ark. Les archives distribuées incluent déjà les fichiers compilés. Pour les régénérer après modification depuis la racine du dépôt, exécuter `npm ci --prefix interface` puis `npm run build --prefix interface`. Inclure `hub/ascendara.js`, `hub/ascendara.css` et `hub/NOTICE.txt` dans le même commit.
