# Ark — Roadmap

Ce fichier est la source de vérité pour le développement d'Ark. L'agent de build doit le consulter avant chaque fonctionnalité et le mettre à jour après une implémentation validée.

**Version courante — v0.8.1 · 27 décembre 2026**

## Coordination

Le fichier `roadmap.md` à la racine de Basile-E/Ark fait le lien entre planification et développement. La planification propose les priorités et les dépendances. Avant chaque fonctionnalité, l’agent de construction lit ce fichier et vérifie l’existant. Après validation, il met à jour le suivi dans le même commit que le code, y compris pour un ajout hors planning. Il laisse les parties incomplètes ouvertes avec une prochaine cible.

### Référence commune

La [roadmap de la branche main](https://github.com/Basile-E/Ark/blob/main/roadmap.md) est l’unique document à modifier. Le plan GameHub v0.3.1 est une archive. Ses numéros étaient des objectifs. Les livraisons ci-dessous décrivent ce qui est réellement disponible.

| Chantier du plan GameHub | Déjà livré dans Ark | Prochaine cible |
|---|---|---|
| v0.4 · Bibliothèque | Fiches, file de transferts, états, identité Ark et liens IGDB | v0.8.1 · Composants React d’Ascendara |
| v0.5 · Import | Fichiers et dossiers envoyés depuis le client | v0.9 · Formats consoles et reprise des envois |
| v0.6 · Téléchargements | File locale et transferts privés | v0.10 · File unifiée et pilotage du serveur |
| Serveur et NAS | Serveur portable et mises à jour stables | v0.11 · Déploiement, accès et récupération |
| v0.7 · Émulateurs | Choix d’un EXE Windows seulement | v0.12 · Détection, dépendances et profils |
| v0.8 · Émulation et recompilation | Sections de classement v0.8 | v0.13 · Outils et profils |
| v0.9 · RecompStore | À développer | v0.14 · Catalogue et distribution |

## Règles de suivi

- Une tâche ne passe à `[x]` qu'après un test adapté et une vérification du comportement.
- Ajouter une note courte sous la tâche terminée avec la version, les tests et les limites connues.
- Déplacer une tâche uniquement si ses dépendances ou sa priorité changent.
- Ne pas supprimer une idée. La déplacer dans `Idées à planifier` si elle n'a pas encore de version.
- Mettre à jour la version courante et la date dans l'en-tête après chaque livraison.
- Signaler explicitement les fonctionnalités non testées sur Windows, Linux, macOS ou Steam Deck.

## Livraisons

L’historique v0.1 à v0.4 reprend le guide GameHub et les archives de la première feuille de route. Le dépôt Ark commence en v0.5. Les contrôles actuels portent sur la version courante. Les anciennes versions n’ont pas toutes été relancées.

### v0.1 à v0.3.1 — Fondations

- [x] v0.1 · Fork local d’Ascendara, client et serveur séparés, premier scanner, catalogue HTTP avec clé, serveur Windows portable et sélection des bibliothèques.
  - Vérification dans le guide GameHub et les tests du catalogue et de persistance. HTTP en clair sur réseau privé.
- [x] v0.2 · Partage explicite et transferts à la demande avec progression, reprise et SHA-256.
  - Tests de transfert, ZIP et BIN. L’autorisation initiale était temporaire.
- [x] v0.3 · Partages persistants, dossiers portables et sous-dossiers, bibliothèque hors ligne, extraction ZIP, RAR et 7z, mémorisation sécurisée de la connexion.
  - Tests de partage et de chemins. RAR et 7z nécessitent 7-Zip, la mémorisation dépend du stockage sécurisé disponible.
- [x] v0.3.1 · Diagnostic de connexion et prise en charge des réponses lentes.
  - Test réseau avec une réponse au-delà de huit secondes.

### v0.4 à v0.6.1 — Bibliothèque et mises à jour

- [x] v0.4 · Import d’EXE, installations locales, association du programme, bouton Jouer, distinction Disponible, Téléchargé, Installé et À vérifier, filtre par état, fiches Steam avec jaquettes, descriptions, genres, développeurs et dates, correction par AppID.
  - Tests de correspondance et de l’interface. L’installation reste manuelle. Retirer une fiche locale conserve les fichiers.
- [x] v0.4 · File de transferts visible, choix de destination, pause, reprise et gestion des erreurs.
  - Tests de file et de téléchargement. File séquentielle en mémoire, destination conservée pour la session.
- [x] v0.5 · Regroupement des jeux, inspection des ZIP, chemin complet de l’EXE côté serveur et structure des versions GitHub.
  - Tests du scanner et des archives. Les chemins absolus restent sur le serveur.
- [x] v0.6 et v0.6.1 · Noms Ark et Ark Server, bouton de mise à jour serveur, ZIP local ou version stable GitHub avec vérification SHA-256, accès public sans jeton GitHub.
  - Tests des manifestes et de l’intégrité du téléchargement. Un ZIP choisi à la main doit provenir d’une source fiable.

### v0.7 à v0.7.5 — Découverte, échanges et identification

- [x] v0.7 · Version affichée, détection Steam, GOG, Epic, Unity et Unreal, choix du programme principal, corrections persistantes et masquage.
  - Tests de découverte dont Black Flag et sélection solo. Les jeux ambigus restent à vérifier.
- [x] v0.7.1 · Préparation des mises à jour dans un dossier portant le numéro de version.
  - Tests de conservation des dossiers existants. Ouverture manuelle de la nouvelle copie.
- [x] v0.7.2 · Client autonome Apple Silicon, vues Détectés, À vérifier et Tout, partage automatique facultatif, téléchargement d’un fichier ou dossier inconnu.
  - Tests du navigateur, révocation et transferts. Transférer une ROM ou un PKG ne signifie pas que son contenu est identifié.
- [x] v0.7.3 · Envoi client vers serveur de fichiers, archives et dossiers multifichiers, réception activée par bibliothèque, progression, annulation, refus des noms existants, SHA-256 et nouveau scan.
  - Tests d’envoi, doublons, interruption et intégrité. Un seul envoi à la fois, sans reprise.
- [x] v0.7.3 · Bouton de mise à jour du client Windows x64 et Mac Apple Silicon.
  - Contrôle des archives, détection GitHub et lancement Mac. La version précédente est conservée.
- [x] v0.7.4 · Identifiant interne `arkGameId` séparé du paquet, manifestes Steam, GOG et Epic, lecture de `steam_appid.txt`, identifiants transmis au client et conservés lors du téléchargement.
  - Tests des deux scanners, du catalogue, des homonymes et du changement de contenu. Sans identifiant externe, la clé dépend de l’emplacement.
- [x] v0.7.4 · Fiches Steam par AppID, cache par jeu, dédoublonnage, lecture locale prioritaire et file de tâches en arrière-plan et trois chargements réseau en parallèle au maximum.
  - Tests avec réponses simulées, correction manuelle et cache après renommage. La recherche par titre subsiste sans AppID. Les identifiants Epic et GOG ne donnent pas de correspondance Steam automatique.
- [x] v0.7.4 · Roadmap partagée et règles de suivi intégrées au dépôt.
  - Comparaison avec la roadmap initiale et les livraisons. Les numéros futurs sont des cibles révisables.

- [x] v0.7.5 · Association de chaque `arkGameId` éligible à Wikidata et IGDB par identifiant Steam ou GOG. Résolution par lots sur demande, stockage serveur et diffusion dans le catalogue. Association manuelle par URL ou numéro IGDB dans Ark.
  - Test réel sur Portal 2 (Steam 620, Wikidata Q279446, IGDB 72), tests automatisés de persistance, transmission et rejet des ambiguïtés. Les corrections manuelles sont locales. Couverture variable selon Wikidata, correspondance GOG testée avec données simulées.

- [x] v0.7.5 · Contrôle des dépendances ZIP avant publication et fusion du plan GameHub.
  - Le contrôle rejette le paquet Windows v0.7.4 et accepte les deux archives v0.7.5. Depuis Windows v0.7.4, extraire manuellement le nouveau ZIP dans un dossier vide.

**Validation v0.7.5** — 39 tests Node et parcours Electron sur Mac Apple Silicon. Paquet Windows contrôlé par extraction, sans exécution native. Windows, Linux, Mac Intel et Steam Deck restent à tester sur appareil. Aucun débit Steam réel garanti.

### v0.8.0 — Interface Ark et services du NAS

- [x] Accueil, sélection de jeux, logo Ark, navigation flottante rétractable, réglages, transitions et 18 palettes reprises d’Ascendara.
  - Contrôle des écrans Electron et changement de thème. Adaptation des vues principales, sans migration intégrale de l’application React.
- [x] Recherche, tri, genres, favoris, fiches, vues NAS et locales, transferts et exploration de quatre sélections Steam sur demande.
  - Test réel du catalogue Steam et des images. Parcours Electron de connexion, file de téléchargement et envoi. Le moteur de transfert est celui d’Ark.
- [x] Sections Émulation et Recompilation, détection de formats ROM par extension et affectation manuelle depuis une fiche.
  - Test GBA et reclassement dans Electron. Aucun émulateur intégré ni compilation automatique.
- [x] Favoris et sections communs pour les jeux du serveur, synchronisation à la reconnexion, au retour dans l’application ou sur demande.
  - Vérification du catalogue après changement et redémarrage du serveur. Pas de synchronisation des sauvegardes.
- [x] Téléchargement direct sur Ark Server depuis le client avec validation sur le PC serveur.
  - Test HTTPS sur un fichier public, refus, destination existante et transfert incomplet. Liens directs HTTPS publics sans paramètres ni redirections uniquement.

**Validation v0.8.0** — 41 tests Node, parcours Electron et contrôle visuel sur Mac Apple Silicon. Vérification des paquets et de la mise à jour. Windows non lancé nativement. Linux, Mac Intel et Steam Deck non testés.

### v0.8.1 — Intégration React d’Ascendara

- [x] Reprendre le code du dock animé, du carrousel, des raccourcis et des cartes de bibliothèque et de découverte.
- [x] Afficher les jeux récents sur grand écran après un lancement réussi via Ark.
- [x] Relier l’en-tête des fiches, les aperçus des 18 thèmes et les cartes de téléchargement aux données d’Ark.
- [x] Distribuer le code compilé et les mentions de licence dans les deux paquets.

**Validation v0.8.1** — 41 tests Node réussis. Parcours Electron sur Mac Apple Silicon avec trois téléchargements et un envoi. Extraction des deux paquets via le mécanisme de mise à jour et lancement du client Mac. Windows non lancé nativement. Linux, Mac Intel et Steam Deck non testés.

## Prochaines versions

### v0.8.2 — Suite de l’interface Ascendara

- [ ] Intégrer le reste des fiches et des paramètres d’Ascendara, les animations avancées et le réglage de l’ordre des onglets.
- [ ] Compléter la personnalisation des thèmes et les préférences par appareil.
- [ ] Étendre la découverte à d’autres sources et ajouter les captures d’écran aux fiches.
- [ ] Étendre la synchronisation au-delà des favoris et sections, notamment aux sauvegardes avec gestion des conflits.

### v0.9 — Import et formats multiplateformes (plan v0.5)

- [ ] Compléter la progression et la vérification des envois par la vitesse, la pause et la reprise.
- [ ] Détecter les doublons par contenu.
- [ ] Permettre au client de choisir parmi les bibliothèques autorisées.
- [ ] Option « Déplacer vers le serveur » avec suppression locale après confirmation.
- [ ] Détecter les ROMs et formats rétro.
- [ ] Détecter NSP, NSZ, XCI et XCZ pour Nintendo Switch.
- [ ] Détecter PKG pour PlayStation et distinguer les types de paquets.
- [ ] Détecter ISO, BIN/CUE, CHD, PBP, CSO, WBFS et RVZ.
- [ ] Détecter les ensembles M3U et les fichiers multidisques.
- [ ] Regrouper les mises à jour et DLC avec leur jeu de base.
- [ ] Gérer les régions et versions quand l'information est disponible.
- [ ] Permettre la correction manuelle des regroupements.

### v0.10 — Gestionnaire de téléchargements (plan v0.6)

Le module de transfert privé et les cartes de progression d’Ascendara sont déjà réutilisés. Le gestionnaire complet reste à intégrer.

- [ ] Intégrer le gestionnaire de téléchargements d'Ascendara dans Ark.
- [ ] Unifier téléchargements externes, transferts NAS et uploads.
- [ ] Ajouter téléchargements simultanés et priorités.
- [ ] Ajouter limitation de bande passante.
- [ ] Ajouter historique et reprise après redémarrage.
- [ ] Étendre les liens HTTPS externes au client et proposer le choix de la destination client ou serveur.
- [ ] Gérer les sources externes et les sources privées compatibles.
- [ ] Étendre les erreurs détaillées et les actions de reprise aux téléchargements externes et aux envois.
- [ ] Ajouter la gestion à distance des téléchargements du serveur.
- [ ] Séparer les sources autorisées des fichiers importés par l'utilisateur.

### v0.11 — Serveur, NAS et mises à jour

- [ ] Afficher les notes de version pendant la vérification GitHub.
- [ ] Sauvegarder la configuration et la base avant mise à jour.
- [ ] Redémarrer automatiquement le serveur.
- [ ] Prévoir un retour à la version précédente en cas d'échec.
- [ ] Ajouter un canal bêta au canal stable.
- [ ] Déployer le serveur Linux avec Docker.
- [ ] Déployer le serveur dans une VM ou un conteneur Proxmox.
- [ ] Ajouter la découverte automatique du serveur sur le LAN.
- [ ] Ajouter HTTPS ou une méthode sécurisée pour les réseaux non fiables.
- [ ] Ajouter comptes utilisateurs et appareils autorisés.

### v0.12 — Émulateurs, dépendances et installation

- [ ] Détecter les émulateurs installés par appareil.
- [ ] Associer automatiquement une plateforme à un émulateur.
- [ ] Permettre la sélection manuelle de l'émulateur.
- [ ] Gérer les profils de configuration par jeu et par appareil.
- [ ] Détecter les BIOS requis sans distribuer de fichiers propriétaires.
- [ ] Détecter Visual C++, DirectX, .NET, Java et autres dépendances PC.
- [ ] Vérifier les versions des dépendances.
- [ ] Signaler les dépendances manquantes avant installation.
- [ ] Ajouter un assistant de configuration d'émulateur.
- [ ] Détecter et proposer l'émulateur adapté pour Windows, Linux, macOS et Steam Deck.
- [ ] Ajouter installation et désinstallation propres.
- [ ] Ajouter installation des redistribuables avec confirmation explicite.
- [ ] Étendre le bouton Jouer aux profils et aux arguments de lancement.

### v0.13 — Sections Emulation et Recompilation

Les sections existent depuis la v0.8. Les outils de lancement et de compilation restent à intégrer.
- [ ] Créer un gestionnaire des logiciels de jeu et émulateurs.
- [ ] Afficher les émulateurs disponibles, installés, configurés et en erreur.
- [ ] Gérer les manettes, contrôleurs et profils par plateforme.
- [ ] Gérer les mods, patches et configurations par jeu.
- [ ] Ajouter les sauvegardes par plateforme et par émulateur.
- [ ] Créer les fiches de projets de recompilation.
- [ ] Déclarer les fichiers originaux requis par chaque projet.
- [ ] Détecter les compilateurs, SDK et dépendances de build.
- [ ] Permettre la compilation locale ou sur Ark Server.
- [ ] Stocker les builds compilés et leurs versions.
- [ ] Ajouter les scripts de lancement et de mise à jour des projets.

### v0.14 — RecompStore

- [ ] Créer le catalogue RecompStore.
- [ ] Publier les métadonnées, scripts, patches et outils autorisés.
- [ ] Ne jamais distribuer automatiquement les fichiers propriétaires du jeu original.
- [ ] Vérifier les prérequis avant téléchargement ou compilation.
- [ ] Gérer les versions, canaux stable et beta.
- [ ] Vérifier les signatures ou empreintes des outils et builds quand elles existent.
- [ ] Ajouter les mises à jour des projets de recompilation.
- [ ] Ajouter une page de licence et d'origine pour chaque composant.

## v1.0 — Ark personnel complet

- [ ] Finaliser le launcher Ark et uniformiser les noms visibles avant la refonte graphique post-v1.
- [ ] Bibliothèque universelle PC, Mac, Linux, consoles et recompilations.
- [ ] Installation en un clic depuis Ark Server.
- [ ] Synchronisation des sauvegardes entre appareils.
- [ ] Suivi de l'état d'installation sur chaque appareil.
- [ ] Mode manette et interface TV (mode Big Picture).
- [ ] Vérifier le lancement hors connexion de chaque type de jeu installé, au-delà de la bibliothèque locale Windows.
- [ ] Gestion des versions, DLC et correctifs.
- [ ] Documentation utilisateur et procédure de récupération.

## Après la v1

- [ ] Fournir un véritable installateur Ark qui place l’application dans Applications sur Mac et crée un raccourci sous Windows.
- [ ] Mettre Ark à jour sur place en remplaçant l’ancienne version après vérification, avec restauration en cas d’échec.
- [ ] Vérifier les derniers libellés GameHub et les remplacer par Ark dans les écrans et outils annexes.
- [ ] Définir le logo, les couleurs et l'identité visuelle Ark.
- [ ] Ajouter une suite de tests multiplateforme.
- [ ] Signer les exécutables Windows et macOS.
- [ ] Ajouter des logs consultables et un mode diagnostic exportable.

## Idées à planifier

### Métadonnées et bibliothèque — hors du périmètre v0.8

**Objectif de validation** — associer un jeu sur le serveur, vérifier sa fiche sur deux clients puis retrouver la correction après redémarrage, sans nouvelle recherche par titre.

- [ ] Conserver l’identité d’un jeu sans manifeste après déplacement.
- [ ] Relier les éditions Steam, GOG et Epic au même jeu quand les sources le confirment.
- [ ] Compléter les identifiants PC par ceux des consoles et projets de recompilation.
- [ ] Compléter les correspondances serveur par le stockage des métadonnées et jaquettes.
- [ ] Ajouter une source complémentaire pour les jeux absents de Wikidata.
- [ ] Compléter le cache et la limitation existants par des tentatives automatiques et une reprise persistante.
- [ ] Afficher la confiance de l'identification.
- [ ] Partager la validation manuelle des correspondances entre appareils.
- [ ] Ajouter les filtres par plateforme et source au filtre par état.
- [ ] Ajouter une interface de choix de destination persistante.

### Autres idées

- [ ] Synchronisation avancée des sauvegardes avec résolution de conflits.
- [ ] Installation à distance depuis un autre appareil.
- [ ] Builds différentielles pour économiser la bande passante.
- [ ] Partage contrôlé avec d'autres utilisateurs du réseau.
- [ ] Plugins pour ajouter de nouvelles plateformes et sources.
