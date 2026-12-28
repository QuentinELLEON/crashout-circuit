# Jouer à quatre téléphones

1. Sur l’ordinateur de la table, lancer `npm ci`, `npm run build`, puis `npm run start:local`. Ouvrir le lien **Table hôte** dans Chrome ou Edge. Les téléphones et la table utilisent le même Wi-Fi.
2. Choisir **Course**, puis **Téléphone** dans chacune des quatre fiches de poste. Chaque joueur scanne le QR de son poste ou ouvre le lien **Joueurs**, saisit le code de séance et choisit son équipe et son rôle.
3. Vérifier les quatre états **Connecté**, puis choisir **Créer le circuit**. Tracer les deux demi-circuits et lancer la course depuis la table. Le QR **Spectateurs** est destiné au public et ne réserve aucun poste.

| Rôle | Commandes sur téléphone | Interaction sur la table |
| --- | --- | --- |
| Pilote | Direction tactile ou gyroscope, accélération en mode pédale tactile, trois vues et bouton Réparer. | Suivre la course et retrouver sa voiture par son équipe lors de l’effet Poulpe. |
| Copilote | Bonus, réparation à deux, annonce, activation et retrait des objets. Mode accessibilité pour viser depuis le téléphone. | Poser l’objet annoncé avec deux contacts, jouer le boost ou tenir la fourche du lance-pierre hybride. |
| Hôte | La préparation, les réglages et la pause se font sur la table ou depuis `/admin`. | Appareils par poste, dessin partagé et départ. |

Le salon joueur utilise `/ws/player`. `Join` demande une place ou la reprend avec son jeton. `Joined` confirme le poste et transmet son jeton à ce téléphone. `JoinRejected` détaille le refus, par exemple si le poste est déjà pris. `State` ne contient aucun jeton de reprise. Après une coupure, la même page peut demander la reprise et la direction revient entre-temps au neutre. `SetTheme` vient normalement de la table et se répercute sur les vues. `SetAccessibility` appartient au copilote et `RemotePlacementResult` lui confirme la pose ou son refus. Les détails par rôle sont dans le [catalogue réseau](protocole-spectateur.md).

## Direction et capteurs

- **iPhone, Safari**. Ouvrir **Activer le gyroscope en HTTPS** depuis les réglages du poste. Sous iOS, installer puis approuver le certificat local si demandé. Tourner en paysage, toucher **Activer le volant**, accepter l’accès au capteur et garder le téléphone droit pendant la calibration.
- **Android, Chrome**. Ouvrir aussi l’adresse HTTPS de la séance, passer en paysage et suivre l’invite de calibration. En cas de capteur absent, la direction tactile reste disponible.
- Le QR HTTP local rend la direction tactile immédiatement disponible. Le lien HTTPS reprend le même poste. Un certificat de confiance ou un tunnel HTTPS convient également. Pour les deux modes d’hébergement, voir le [README](../README.md#https-pour-les-téléphones).

## Dépannage

| Symptôme | Vérification |
| --- | --- |
| Le téléphone ne joint pas la table | Utiliser l’adresse réseau annoncée et vérifier que le Wi-Fi invité ne sépare pas les appareils. Autoriser le trafic local vers Node sur l’ordinateur de la table. |
| Le port est déjà utilisé | Fermer l’ancienne instance ou choisir un autre `PORT`. Reprendre les liens et QR affichés dans la nouvelle instance. |
| Le capteur reste indisponible | Vérifier HTTPS et la confiance du certificat, autoriser le mouvement dans le navigateur, puis recalibrer en paysage. Utiliser le joystick pendant le dépannage. |
| Le poste est pris après une coupure | Rouvrir le même onglet et attendre la reprise. Depuis `/admin`, l’hôte peut libérer le poste si le téléphone a changé. |

## Recette sur appareils physiques

Consigner le modèle, la version du système, le navigateur, la date et les résultats dans [les sessions de test](sessions-de-test.md). Les cases restent à valider sur iPhone Safari iOS 16 ou plus et sur Android Chrome.

- [ ] Scanner un QR, vérifier l’équipe et le rôle, parcourir l’attente, le départ, la pause et le résultat.
- [ ] Activer HTTPS et le gyroscope, autoriser puis refuser le capteur, calibrer et conduire un tour. Verrouiller le téléphone, vérifier la neutralisation puis reprendre le même poste.
- [ ] En roulant, passer entre Périphérique, Cockpit et Poursuite. Changer les six thèmes sur la table et vérifier la mise à jour des vues 3D.
- [ ] En mode copilote classique, annoncer puis poser un objet sur la table. Annuler une pose, puis laisser une autre annonce expirer.
- [ ] Avec VoiceOver et TalkBack, placer un mur et un boost avec les commandes. Vérifier le focus, les messages d’aperçu et le motif lors d’un refus.
- [ ] Dans **Scénarios → Bonus : poulpe**, vérifier que le pilote peut garder la direction sur le téléphone, suivre sa voiture sur la table puis retrouver sa caméra.

`npm run test:phones-e2e` vérifie les quatre places, les entrées de conduite, la reprise privée, le refus de POWER pour le pilote et les deux parcours de pose. Il est lancé par `check` et `verify`.
