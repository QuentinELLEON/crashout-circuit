# Scénarios guidés : ce qui est livré (issue #77)

Menu **SCÉNARIOS** de la table, moteur `server/scenarios/`, instructions partagées `client-shared/scenarioLessons.ts`. Le bouton TUTORIEL est masqué par défaut (`CRASHOUT_TUTORIAL_BUTTON=1` le réactive) ; tout le code du tutoriel est conservé.

Le menu de la table propose **T1 · Copilote · Mode classique** et **T2 · Copilote · Mode accessibilité** en Démonstration. La préparation attend le téléphone et ouvre directement le circuit prédéfini. Les consignes se lisent sur le téléphone, y compris dans la carte plein écran, et la première action attendue reprend la course. T1 se termine au tir hybride. T2 comprend la pose des objets et guide le testeur vers **Réglages → Activer le gyroscope en HTTPS** si le contexte HTTP bloque l’inclinaison. Les arrêts, reprises et validations figurent dans le journal. **N2**, **N3** et **N4** sont disponibles dans **/admin** et servent au parcours **P0**.

**Hors périmètre, décision de l'équipe : le Magicien d'Oz.** Aucune séquence Oz n'est simulée : les étapes 13 (mur) et 15 (piliers) de E1 sont retirées, `client-oz/` n'est pas touché, et le mode Évaluation signifie seulement « joueurs humains, aucun indice visible ». C'est un écart assumé par rapport au texte initial de l'issue.

## Fonctionnement

- Un scénario est une donnée (`server/scenarios/catalog/`) : titre, durée, appareils, notion, étapes. Une étape porte une consigne par rôle (variante par équipe possible), une démonstration, les **événements réels** qui la valident (jamais une minuterie), une mise en place, des retours arrière automatiques (`keep`), l'échelle d'aide 1 à 3 (le niveau 4 est une intervention technique), des observations et les gestes des acteurs simulés.
- **Démonstration** : les rôles que personne ne tient sont joués par des acteurs (pilote automatique, copilote scripté) qui passent par les mêmes règles qu'un joueur ; leurs événements sont étiquetés `actor` dans le journal. Un téléphone connecté ou une commande humaine récente prend la place de l'acteur. Un seul poste est mis en avant à la fois (`scenarioFocus`) : la table s'assombrit sauf autour de la voiture et du poste regardés, une seule carte courte (une phrase, la démonstration, des pastilles d'étape, un « Passer › » discret) s'affiche devant ce joueur, et les téléphones des autres joueurs se limitent à « Regardez la table. ». Quand l'équipe regardée a fini, le regard passe à l'autre.
  Choix de conception issus d'une veille sur les tutoriels et modes démo d'autres jeux : une mécanique à la fois, projecteur sur l'élément à regarder, démonstration montrée plutôt que décrite, étape passable (Roblox « onboarding techniques », Apple « Onboarding for Games », mode attract des bornes d'arcade).
- **Conduite automatique** : les deux voitures suivent chacune leur voie (centre décalé de ±24 px, `laneOf` dans `server/modes/AutomaticPilot.ts`) et ne se superposent plus ; l'acteur « ramasser » les place dans la voie du bonus visé.
- **Menu provisoire** : le menu de la table n'affiche pour l'instant que les cinq séquences S1 à S5, précédées en Démonstration des deux tutoriels du copilote (T1, T2) ; le catalogue ci-dessous reste complet et lançable depuis /admin. Voir [scenarios-provisoires.md](scenarios-provisoires.md).
- **Rythme de la démonstration** (`server/scenarios/scenarioPacing.ts`) : les rôles simulés attendent le temps de lire la consigne (4 s plus 55 ms par caractère du texte le plus long de l'étape, 15 s au plus ; N10 passe de 8 s à 40 s au total) avant leur premier geste, et une étape validée reste affichée 3 s (« Étape validée. ») avant la suivante ; « Passer › » pendant cette pause passe à la suite sans être consigné comme un saut. La validation reste un événement réel : seule la suite est retardée. Ni l'Évaluation (aucun acteur, les joueurs avancent à leur rythme) ni les tutoriels du copilote (déjà arrêtés avant chaque geste) ne sont concernés.
- **Évaluation** : aucun acteur, aucune consigne ni aide sur la table et les téléphones ; seules restent les questions de l'étape et les alertes de jeu. L'animateur lit les consignes depuis /admin.
- **Journal** horodaté (`/api/scenario-log`, JSON ou `?format=csv`, protégé comme /admin) : étape, équipe, niveau d'aide, événement validé et son auteur, « Passer › », réponses, observations (200 caractères). Les cellules CSV commençant par `= + - @` sont préfixées d'une apostrophe.
- Le tutoriel et un scénario s'excluent : l'un ne démarre pas pendant l'autre.

## Livré par scénario

| Id | Scénario | Étapes | Démonstration jouée en test | Évaluation (événements rejoués) | Réseau multi-rôles |
|---|---|---|---|---|---|
| N1 | Composer ses appareils | 4 | oui | n/a (démarre en préparation) | oui |
| E1 | Évaluation coopérative (sans Oz) | 10 | oui | n/a (circuit dessiné par les joueurs) | non |
| N2 | Le stock secret et le bonus volé | 4 | oui | oui | oui |
| N3 | Du téléphone à la piste | 4 | oui | oui | oui |
| N4 | Deux pannes en même temps | 2 | oui | oui | non |
| N5 | Changer d’appareil en pleine course | 3 | oui | oui | non |
| N6 | Le téléphone qui s’éteint | 3 | oui | oui | oui |
| N7 | Regarder où ? | 4 | oui | oui | non |
| N8 | Le public et l’animateur | 4 | oui | oui | non |
| N9 | Dessiner à quatre mains | 3 | oui | n/a (dessin humain) | non |
| N10 | Sous l’encre | 3 | oui | oui | non |
| P0 | Parcours de soutenance | 13 | oui | n/a (démarre en préparation) | non |

## Tâche → dispositif → territoire → justification

| Scénario | Tâche | Dispositif | Territoire | Justification |
|---|---|---|---|---|
| N1 | Choisir l'appareil de chaque poste, voir une place prise refusée, lancer, reprendre un téléphone coupé | Table (écran de préparation, QR par poste) + téléphones | Groupe (préparation) puis privé (poste) | Association dynamique des appareils : le choix est public et réversible, le refus est expliqué sur le téléphone |
| E1 | Circuit, conduite auto puis manuelle, boost, lance-pierre, réparation, piste, manche libre | Table + téléphones | Groupe (piste, objets) et privé (stock) | Pattern de déroulement complet sans aide ; mesure de la complémentarité pilote / copilote |
| N2 | Ramasser en secret, armer, se faire voler le bonus | Table + téléphones copilotes | Privé → groupe, transition de territoire | Le stock est privé, l'armement public ; le geste neutre permet le vol, l'adversaire est prévenu sur son téléphone |
| N3 | Poser, déplacer et se voir refuser un mur depuis le téléphone | Téléphone copilote (accessibilité) + table | Privé (aperçu) → groupe (effet) | Transfert entre appareils avec continuité temporelle ; le refus est motivé |
| N4 | Réparer à deux pendant deux pannes | Table + téléphones pilote et copilote | Groupe (jauge) et privé (alerte) | Surcharge informationnelle : une seule alerte prioritaire par téléphone (`client-shared/priorityAlert.ts`) |
| N5 | Passer de l'automatique à la pédale et revenir | Téléphone pilote | Privé | Réversibilité du mode de conduite ; le mode gyroscope/joystick est local au téléphone et n'est pas mesuré |
| N6 | Téléphone coupé, repris au même poste ou par un autre téléphone | Téléphones + table | Privé (poste) / groupe (état affiché) | Continuité d'état : jeton de reprise, voiture en automatique pendant la coupure |
| N7 | Lire une information critique sur la table ou sur le téléphone | Table et téléphones | Groupe vs privé | Mesure du lieu de lecture et de la perte d'attention |
| N8 | Public, animateur, journal | Spectateur + /admin | Public | Un seul ordinateur suffit : pause, passage d'étape, téléchargement du journal |
| N9 | Placer deux points et dessiner chacun sa moitié | Table | Groupe | Conscience spatiale ; tâche collaborative et compétitive |
| N10 | Ramasser une encre, la lancer, subir la tache sur son écran | Table + téléphone du pilote cyan | Privé (écran du pilote) / groupe (effet visible) | Perturbation ciblée entre équipes : la tache couvre l'écran du pilote sur téléphone et réduit sa maniabilité ; l'événement `inkSplat` valide l'étape |
| P0 | Enchaîner les extraits de N1, E1, N2, N3, N4, N6 | Table + quatre téléphones | Tous | Démonstration de soutenance de 12 minutes |

## [À VÉRIFIER] du catalogue : résultat

| Point | Résultat |
|---|---|
| Arbitrage de concurrence entre deux copilotes (N3) | **N'existe pas dans le code.** L'étape est remplacée par un refus expliqué (`remoteRefused`). |
| Pause automatique après une longue coupure (N6) | **Absente du code** ; non livrée. |
| Migration en cours de course (N5) | Seul le mode AUTO / PÉDALE est observable côté serveur ; gyroscope et joystick restent locaux au téléphone. |
| Passage en AUTO du pilote déconnecté | Vérifié : le serveur le conduit en automatique, quel que soit le mode. |
| Reprise d'une place en course | Un téléphone ne peut reprendre une place que par son jeton, ou après libération par l'animateur (/admin). |
| Journal complet sans Oz | Oui pour les scénarios (`/api/scenario-log`) ; `/api/oz-log` reste limité aux objets. |
| Dessin du circuit en démonstration (N9, E1) | Non simulable : seuls les événements du dessin (`anchorPlaced`, `strokeAccepted`, `trackGenerated`) sont émis par l'acteur ; en Évaluation les joueurs dessinent. |

## Impossible sans le matériel

Toucher réel sur la dalle, tangibles LEGO, latence du panneau et des téléphones, gyroscope iOS en HTTPS, manette Wii, lisibilité depuis chaque bord et durée réelle des séances n'ont **pas** été vérifiés. Les événements de connexion (refus, coupure, reprise) sont simulés par un acteur en Démonstration.
