# Crashout Circuit — Catalogue des scénarios de démonstration (issue #77)

> Prépare le remplacement du tutoriel par des **simulations de scénarios guidées** (issue #77). Rédigé le 7 décembre 2026 d'après le cours *IHM réparties* (`IHMRéparties2627_VChristian.pdf`), [requis-ihm-reparties.md](requis-ihm-reparties.md), [perimetres-et-scenarios.md](perimetres-et-scenarios.md) et l'état du code à cette date.
> Les termes de territoire (**Gr** groupe · **St** stockage · **Pe** personnel · **Pr** privé) et de continuité viennent du cours (diapos 30 à 36 et 50 à 52).
> Ce que le code fait réellement est marqué **[CODE]** ; ce qui reste à construire ou à vérifier est marqué **[À FAIRE]** ou **[À VÉRIFIER]**. Aucun des scénarios N1 à N10 n'a été joué sur du matériel.

## 1. Inventaire de ce qui existe déjà

### 1.1 Dans l'application (jouable)

| Réf. | Scénario | Où | Contenu |
|---|---|---|---|
| A1 | **TUTORIEL à quatre** (code conservé, bouton désactivé par l'issue #77) | `server/modes/Tutorial.ts`, `client-shared/tutorialLessons.ts`, `client-table/ui/TutorialOverlay.ts` | 16 étapes validées par des événements réels : `identify` (clé de réparation de chaque poste, puis 3 s de feux) → `steer` → `pickup` → `power` → `sling` → `boostPickup` → `boostPower` → `boost` → `boostCross` → `borderPull` → `repair` → `wall` → `pylon` → `arc` → `depot`. Variante clavier `?tutorial=pc` : retire `identify`, `borderPull`, `depot`, ajoute `pedal`. Retour arrière automatique si le contexte disparaît ; bouton **Passer ›** |
| A2 | **COURSE** | Table, phase `LOBBY → SETUP → MAP → READY → RACE → RESULT` | Choix de l'appareil par poste (table, téléphone, manette Wii), QR individuel, création du circuit à deux équipes, révélation et tirage de la ligne, course 3 tours |
| A3 | **ESSAI OBJETS** (`CRASHOUT_DEV_TOOLS=1`) | `StartTangibleTest` | Circuit prédéfini, pilotes automatiques, pose de mur et piliers par Oz |
| A4 | **Essai solo** `/test` | `client-phone/test.html`, `testHub.ts` | Trois parcours : téléphone (`try-phone`), clavier (`try-pc`), spectateur (`try-watch`) |
| A5 | **Pilote manette Wii** `/wiimote` | `client-wiimote/` | Pilotage WebHID, partie solo |
| A6 | **Spectateur** | `client-spectator/` | Vue 3D, caméras, émoticônes vers la table |
| A7 | **Salon et administration** `/admin` | `server/net/local/adminHttp.ts` | Réglages, exclusion d'un poste, retour au lobby, démarrage du tutoriel |

### 1.2 Dans la documentation

| Réf. | Scénario | Fichier |
|---|---|---|
| B1 | **Prototype `piste-vivante`** : 6 scènes (00 tracer à deux, 01 déformer la piste, 02 passer en fantôme, 03 dessiner un boost, 04 lance-pierre, 05 sortie et respawn) | `prototypes/piste-vivante/README.md` (à ne pas modifier) |
| B2 | **S1 à S8** : soirée à quatre, vol de bonus, panne coopérative, coupure Wi-Fi, circuit à deux équipes, première partie (tutoriel), animateur sans Oz, place vide | [perimetres-et-scenarios.md](perimetres-et-scenarios.md) |
| B3 | **Session de test de 45 min** : accueil, tutoriel, course libre avec Oz, questions, journal | `docs/sessions-de-test.md` |
| B4 | **Tâches d'évaluation T1 à T7** (circuit, conduite, objet et POWER, geste de l'objet, déformation, objet posé, réparation) puis course libre | `docs/evaluation/README.md` |
| B5 | **Protocole d'essai manette Wii** (axes, comparaison au téléphone, latence, perte de la manette, deux pilotes, appairage) | `docs/pilote-wiimote-protocole-essai.md` |
| B6 | **Parcours conseillé sur la table** (essai objets en 6 étapes) | `README.md` |
| B7 | **Recette téléphone** (entrée des joueurs, volant, vues pilote, copilote, accessibilité, partie complète) | `docs/reprise-mobile.md` |

### 1.3 Fournis par l'équipe pour l'issue #77

| Réf. | Scénario | Fichier |
|---|---|---|
| **E1** | **Évaluation coopérative** : 12 tâches en 22 à 25 min, niveaux d'aide 0 à 4, deux séquences en Magicien d'Oz intégral (mur, pylônes), manche finale libre | [scenario-evaluation-cooperative.md](scenario-evaluation-cooperative.md) |

Les 100 scénarios d'acceptation de `scripts/acceptance/` sont des tests automatiques, pas des démonstrations.

### 1.4 Couverture des notions du cours par l'existant

| Notion du cours | Couverte par | Manque |
|---|---|---|
| Pattern de connexion (QR sur le dispositif central) | A2, S1 | Aucun scénario guidé qui le fait *jouer* et mesurer |
| Pattern de déroulement de partie | A2 | Pas présenté comme tel aux joueurs |
| Territoires et transition privé → public | S1, S2 (texte seulement) | Rien de jouable qui le montre |
| Association dynamique des appareils | A2 (choix par poste) | Arrivée et départ en cours de partie non scénarisés |
| Continuité d'état, sémantique, temporelle | S4 (texte) | Pas de scénario jouable |
| Surcharge informationnelle et technique | Risques de `perimetres-et-scenarios.md` §5 | Aucune mesure ni mise en situation |
| Supervision (grand écran secondaire) | A6 | Non scénarisé |
| Transfert entre appareils (cross-device) | Copilote téléphone : pose à distance, lance-pierre hybride | Non scénarisé |

## 2. Principe commun des simulations

Une **simulation** est un scénario **rejouable et guidé**, comme l'était le tutoriel : chaque étape est **validée par un événement réel du jeu** (jamais par une minuterie), chaque rôle reçoit sa propre consigne sur son appareil, la table montre l'avancement commun, et un retour arrière est automatique si le contexte disparaît. En plus du tutoriel :

- les **rôles absents sont tenus par des acteurs simulés** (pilote automatique, copilote scripté, pose d'objets simulée à la place d'Oz) pour qu'une personne seule puisse présenter le scénario ;
- le **journal** consigne chaque étape, chaque usage de « Passer » et chaque niveau d'aide ;
- chaque scénario déclare ses **dispositifs requis**, ses **territoires** et la **notion du cours** qu'il illustre.

## 3. Nouveaux scénarios N1 à N9

Durées indicatives, rôles tenus par des humains ; tous les autres sont simulés. Chaque tableau « Territoires » justifie le choix d'appareil (attente du module : *justification des territoires*).

### N1 · Composer ses appareils (table mixte)

**Notions** : association dynamique des appareils, répartition par complémentarité, pattern de connexion, retours d'état. **Durée** 4 min. **Appareils** : table + téléphones + (manette Wii facultative).

| Appareil | Territoire | Rôle cognitif |
|---|---|---|
| Table | Gr | Afficher les quatre places (libre, occupée, déconnectée) et le QR de chaque poste ; vue d'ensemble |
| Téléphone | Pe / Pr | Lire le QR (tâche critique), choisir son poste, piloter ou copiloter |
| Manette Wii | Pe | Direction du pilote seulement |

1. **Consigne table** : « Chaque équipe choisit comment elle joue. » Cyan : pilote sur téléphone, copilote sur la table. Rose : pilote sur manette Wii ou téléphone, copilote sur téléphone. *Validation* : `SetSeatDevice` des quatre postes confirmé.
2. Un joueur scanne un QR déjà pris : refus clair (`seat-taken`) sur son téléphone. *Validation* : un refus affiché.
3. Les postes pris sur téléphone **disparaissent de la table** ; les postes restants gardent leurs commandes. *Validation* : `ConfirmSetup`.
4. Une déconnexion volontaire d'un téléphone : la place passe à « déconnectée » sur la table, puis redevient occupée à la reprise.

**Observations** : le joueur retrouve-t-il sa place sans aide ? comprend-il pourquoi son poste n'est plus sur la table ? **Réussite** : quatre places occupées sans que l'animateur parle. **[CODE]** `SetSeatDevice`, `ConfirmSetup`, refus de poste, jeton de reconnexion (`client-shared/playerSession.ts`). **[À FAIRE]** étape de refus guidée.

### N2 · Le stock secret et le bonus volé

**Notions** : territoires privé / groupe, **transition de territoire (R6)**, tâche compétitive, arbitrage du serveur. **Durée** 4 min. S2 des docs approfondi par une question de compréhension.

| Information | Territoire | Appareil |
|---|---|---|
| Stock ramassé | Pr | Téléphone du copilote propriétaire |
| Bonus armé (anneau doré) | Gr | Table, visible de tous |
| Visée du geste | Pr | Téléphone du copilote |
| Effet du geste | Gr | Table, **seulement à l'effet** |

1. Le pilote cyan ramasse un lance-pierre ; le stock n'apparaît **que** sur le téléphone du copilote cyan. *Validation* : `pickup`. **Question posée à l'équipe rose** : « Que sait-on du stock cyan ? » (réponse attendue : rien).
2. Le copilote cyan touche ⏻ : le bonus devient armé et **visible de tous**. *Validation* : `itemArmed`. Animation cohérente téléphone (départ) et table (arrivée).
3. Le copilote rose, **sans stock**, réalise le geste avant lui. *Validation* : `stoneWarning` émis par l'équipe rose.
4. Le copilote cyan reçoit « bonus volé » sur son téléphone ; le stock cyan est vide.

**Observations** : qui croit que l'adversaire voit son stock ? l'armement public est-il compris comme une prise de risque ? **Réussite** : l'équipe rose comprend le vol sans consigne. **[CODE]** stock et armement neutres (`server/rules/armedPickup.ts`). **[À FAIRE]** événement « bonus volé », message ciblé sur le téléphone, question de compréhension.

### N3 · Du téléphone à la piste (pose à distance)

**Notions** : transfert entre appareils, aperçu privé puis effet public, **continuité temporelle**, concurrence entre deux émetteurs. **Durée** 4 min.

| Appareil | Territoire | Rôle |
|---|---|---|
| Téléphone copilote | Pr → Pe | Choisir l'objet, viser sur une vue réduite du circuit, **aperçu privé**, confirmer |
| Table | Gr | Montrer l'objet posé et son effet |
| Téléphone pilote adverse | Pe | Ressentir l'effet (alerte, vibration) |

1. Le copilote choisit le mur, vise sur sa vue du circuit (zoom et déplacement sans geste parasite), voit l'aperçu, confirme. *Validation* : `RemotePlacementResult` accepté. Le mur apparaît sur la table.
2. Il déplace le mur ; la table suit avec un retour local immédiat (< 50 ms) sur le téléphone. *Validation* : second `RemotePlacement`.
3. **Concurrence** : les deux copilotes visent le même pilier ; le premier message valide gagne, l'autre est informé. *Validation* : un refus affiché.
4. Le pilote adverse touche le mur ; réaction visible.

**Observations** : regards table ↔ téléphone, erreurs de geste sur petit écran, perception du délai. **Réussite** : mur posé et déplacé sans l'aide de l'animateur. Comparer avec la pose de E1 étape 13 (objet tangible). **[CODE]** `RemotePlacement` (`server/rules/gameplay/remotePlacement.ts`), `client-phone/copilot/placement/`. **[À VÉRIFIER]** arbitrage de concurrence entre deux copilotes.

### N4 · Deux pannes en même temps (surcharge)

**Notions** : surcharge informationnelle (diapo 52), alerte prioritaire unique, collaboration synchrone sur deux appareils. **Durée** 3 min.

| Appareil | Territoire | Rôle |
|---|---|---|
| Téléphone pilote | Pe | Alerte de panne prioritaire, maintien du contrôle |
| Téléphone copilote | Pe | Alerte de réparation, maintien du contrôle |
| Table | Gr | Icône de panne, jauge partagée, trois feux de reprise |

1. Les deux voitures tombent en panne à quelques secondes d'écart. *Validation* : `carDisabled` ×2.
2. Chaque équipe répare à deux : les deux joueurs **maintiennent chacun leur contrôle** 2 s. Relâcher l'un remet la jauge à zéro. *Validation* : `repairDone` ×2.
3. Pendant la réparation, un bonus est armé et un arc électrique est posé : **une seule alerte prioritaire à la fois** doit rester lisible sur chaque téléphone.

**Observations** : l'équipe comprend-elle qu'il faut tenir ensemble sans explication ? combien d'alertes sont manquées ? **Réussite** : deux réparations sans « Passer ». **[CODE]** réparation à deux, signal sonore et vibration (`client-phone/copilot/RepairAlert.ts`). **[À FAIRE]** file d'alertes à priorité unique, mesure des alertes manquées.

### N5 · Changer d'appareil en pleine course

**Notions** : **répartition par migration**, continuité sémantique et d'état, réversibilité, coût cognitif de la transition. **Durée** 4 min.

| Appareil | Territoire | Rôle |
|---|---|---|
| Table | Gr / Pe | Poste du pilote avec bande de direction |
| Téléphone | Pe | Même tâche, autre modalité (joystick, gyroscope) |
| Manette Wii | Pe | Même tâche, troisième modalité |

1. Le pilote conduit sur la table. *Validation* : `steer` des deux côtés.
2. Il **migre son poste vers son téléphone** en pleine course (QR du poste). La voiture ne s'arrête pas, la vie et le tour sont conservés. *Validation* : poste confirmé sur téléphone.
3. Il passe du joystick au gyroscope, puis **revient** au joystick (réversibilité). *Validation* : mode de direction changé deux fois.
4. Facultatif : il passe à la manette Wii.

**Observations** : hésitation, regard perdu, voiture qui dérive pendant la migration. **Réussite** : aucun état perdu, retour à l'appareil précédent possible. **[CODE]** postes par appareil, gyroscope, manette (`client-phone/pilot/`, `client-wiimote/`). **[À VÉRIFIER]** migration en cours de `RACE` (le code décrit surtout le choix en `SETUP`).

### N6 · Le téléphone qui s'éteint

**Notions** : continuité d'état, résilience, retours d'état (diapo 65 : enregistrement, attente, erreur, déconnecté, serveur injoignable, reconnexion), association dynamique. **Durée** 3 min. S4 des docs, enrichi d'un changement de téléphone.

1. Le téléphone du pilote rose perd le réseau 8 s. La voiture rose passe en **AUTO** ; la table affiche « déconnecté » sur sa place ; le téléphone affiche « reconnexion ». *Validation* : déconnexion détectée.
2. Retour du réseau : même téléphone, même place, état courant, **sans nouveau tirage du circuit**. *Validation* : reprise du poste.
3. Variante : la batterie est vide. Le joueur ouvre `/play` sur **un autre téléphone**, saisit le code de séance et reprend **la même place**. *Validation* : poste repris par un nouvel appareil.
4. Si la coupure dépasse le délai réglé, la partie se met en **pause** et la table explique pourquoi.

**Observations** : le joueur sait-il toujours ce qui se passe ? perd-il son stock ou sa place ? **Réussite** : aucune perte. **[CODE]** `PlayerSeats.disconnect`, jeton de reconnexion, `AutomaticPilot`. **[À VÉRIFIER]** passage en AUTO du pilote déconnecté en course, pause après délai.

### N7 · Regarder où ? (perte d'attention)

**Notions** : raffinement « perte d'attention », lisibilité à distance, **complémentarité** table / téléphone. **Durée** 4 min. Scénario d'**évaluation** plus que de démonstration.

1. Course normale. À intervalles réguliers, une question apparaît **soit sur la table, soit sur le téléphone** : « Combien de tours a fait votre voiture ? », « Quelle équipe a un bonus armé ? », « Que vous demande votre copilote ? ». *Validation* : réponse donnée (touche ou voix notée).
2. L'observateur note : **regards table ↔ téléphone**, réponses justes, collisions pendant la question.
3. Les informations qui comptent doivent être sur la table (vie, tour, bonus armé, panne) ; le téléphone du pilote reste minimal.

**Observations** : temps de réponse, regard prolongé sur le téléphone, voiture sortie de piste pendant la lecture. **Réussite** : les informations critiques sont lues sans quitter la table des yeux. **[CODE]** HUD pilote téléphone (`client-phone/pilot/pilotPanel.ts`). **[À FAIRE]** moteur de questions, enregistrement des réponses, fiche d'observation.

### N8 · Le public et l'animateur

**Notions** : supervision sur grand écran secondaire, **duplication partielle** (même course, autre point de vue), tâche d'animation, journal. **Durée** 4 min.

| Appareil | Territoire | Rôle |
|---|---|---|
| Table | Gr | Course, vue macroscopique |
| Écran ou téléphone spectateur | Pe (lecture) | Vue 3D, caméras, émoticônes |
| `/admin` sur la machine hôte | Pe (animateur) | Pause, réglages, libérer une place, journal |

1. Un spectateur rejoint par QR ; la table affiche le nombre de spectateurs. *Validation* : spectateur connecté.
2. Il envoie une émoticône ; elle apparaît sur la table. *Validation* : émoticône reçue.
3. L'animateur met en pause depuis `/admin`, libère une place bloquée, relance. *Validation* : pause puis reprise.
4. Il télécharge le journal horodaté.

**Observations** : le spectateur voit-il autre chose que les joueurs ? l'animateur reste-t-il hors du champ d'attention des joueurs ? **Réussite** : aucun second ordinateur, journal exploitable. **[CODE]** `client-spectator/`, `spectatorEmotes.ts`, `adminHttp.ts`. **[À VÉRIFIER]** journal complet sans Oz (`/api/oz-log` ne couvre que les objets).

### N9 · Dessiner à quatre mains

**Notions** : territoire de groupe, **conscience spatiale** (orientation des textes selon le bord), tâche à la fois compétitive et collaborative. **Durée** 3 min. Complète E1 étape 6 avec les règles de création de circuit.

1. Cyan place P1 depuis son bord, rose place P2 ; l'ordre imposé est expliqué en cas d'erreur. *Validation* : deux ancres.
2. Cyan relie P1 à P2, puis rose dessine sa moitié ; chaque refus est expliqué. *Validation* : circuit généré.
3. Révélation du revêtement et tirage de la ligne de départ. *Validation* : circuit prêt.

**Observations** : chaque joueur lit-il le texte qui lui est destiné sans tourner la tête ? les refus sont-ils compris ? **Réussite** : un circuit roulable. **[CODE]** création de circuit (`server/rules/session/trackCreation.ts`, `client-table/renderer/mapCreationScreen.ts`).

### N10 · Sous l'encre

**Notions** : perturbation ciblée entre équipes, retour d'état sur l'écran privé du pilote, tâche compétitive. **Durée** 3 min. Le pilote cyan est sur **téléphone**.

1. Rose ramasse une encre (tous les ramassables en donnent pendant l'étape). *Validation* : ramassage rose.
2. Le copilote rose touche POWER : pas de geste, la tache part sur le pilote cyan. *Validation* : `inkSplat` sur cyan.
3. Le pilote cyan répond sur son téléphone à ce qu'il a vu. *Validation* : réponse.

**Observations** : le pilote lit-il la question malgré la tache ? la baisse de maniabilité (60 % de rotation pendant 5 s) est-elle perçue ? **[CODE]** `server/rules/gameplay/ink/inkItem.ts`, `client-shared/inkOverlay.ts`, `server/scenarios/catalog/n10Encre.ts`. **[À VÉRIFIER]** sur un vrai téléphone.

## 4. Parcours de soutenance (P0)

Enchaîne des extraits pour une démonstration de **12 minutes** avec quatre téléphones :

| Min | Extrait | Notion montrée |
|---|---|---|
| 0–2 | N1 étapes 1 et 3 | Connexion, association des appareils |
| 2–4 | E1 étapes 7 et 10 (direction auto, zone de boost) | Complémentarité pilote / copilote |
| 4–6 | N2 étapes 1 à 3 | Privé → public, vol |
| 6–8 | N3 étapes 1 et 2 | Transfert téléphone → table |
| 8–10 | N4 étape 2 | Collaboration synchrone sur deux appareils |
| 10–12 | N6 étapes 1 et 2 | Continuité d'état |

## 5. Couverture des notions du cours

| Notion | E1 | N1 | N2 | N3 | N4 | N5 | N6 | N7 | N8 | N9 |
|---|---|---|---|---|---|---|---|---|---|---|
| Pattern de connexion / association dynamique | | ● | | | | | ● | | ● | |
| Pattern de déroulement | ● | ● | | | | | | | | ● |
| Territoires privé / personnel / groupe | ● | ● | ● | ● | ● | | | | ● | ● |
| Transition de territoire (R6) | ● | | ● | ● | | ● | | | | |
| Répartition complémentarité | ● | ● | ● | | | | | ● | ● | |
| Répartition migration | | | | | | ● | ● | | | |
| Duplication partielle | | | | | | | | | ● | |
| Continuité d'état | | ● | | | | ● | ● | | | |
| Continuité sémantique | | | | | | ● | | | | |
| Continuité temporelle | | | | ● | ● | | | | | |
| Surcharge informationnelle | | | | | ● | | | ● | | |
| Retours d'état (diapo 65) | | ● | | | | | ● | | | |
| Conscience spatiale | ● | | | | | | | | | ● |
| Tâche collaborative inter-appareils | ● | | | | ● | | | | | |
| Tâche compétitive | ● | | ● | ● | | | | | | ● |
