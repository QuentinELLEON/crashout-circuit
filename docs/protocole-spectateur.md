# Rôles et flux de la v1 spectateur

Les commandes détaillées du jeu figurent dans `server/protocol/messages.ts` et passent par les filtres de rôle de `server/net/GameServer.ts`, `tableCommands.ts`, `playerCommands.ts` et `ozCommands.ts`.

| Interface | Vers le serveur | Depuis le serveur |
| --- | --- | --- |
| Table | WebSocket, préparation et départ, réglages, thème, gestes et commandes des postes libres. | État de jeu, phase, retours d’action, horloge. |
| Oz | WebSocket, pose et activation des tangibles selon le mode de jeu. | État de jeu, phase, retours d’action, horloge. |
| Pilote | WebSocket, réservation et reprise de sa place, braquage, accélération, mode de conduite, appui de réparation. Départ solo en séance de test. | État de jeu, phase, retours d’action, horloge, réponse privée de réservation. |
| Copilote | WebSocket, réservation et reprise de sa place, actions de copilote autorisées par la session. | État de jeu, phase, retours d’action, horloge, réponse privée de réservation. |
| Spectateur | Requête GET sur le flux SSE avec le code de séance. Le cadrage se règle dans le navigateur. | État réduit pour la course, phase, résultat. La piste complète est envoyée à l’arrivée, à la reconnexion et à chaque nouvelle version. |

Le QR **Spectateurs** est sur l’écran de préparation et ouvre `/watch?room=CODE`. Les postes sur téléphone ont chacun leur QR vers `/play`. Le spectateur a un identifiant émis à l’ouverture du flux et compte dans `viewers`, indépendamment des quatre places. Le serveur ne fixe actuellement aucun plafond de connexions spectateur. Pour devenir joueur, le spectateur repasse par **Rejoindre** et choisit un poste disponible. Le navigateur renouvelle la connexion après une coupure, sauf refus d’un code de séance invalide.

Le flux réduit fournit la phase, le thème, la géométrie, les voitures et les objets visibles. Il omet les jetons, noms des joueurs, entrées, stocks, demandes de pose et réglages internes. Quand le spectateur est activé, les WebSockets de contrôle table et Oz exigent un accès hôte initialisé avec le lien privé affiché dans Terminal.

Le banc d’essai `/commentateur` utilise le flux passif de Grand Prix, avec `view=grand-prix`. L’indice du prochain point de contrôle, calculé à partir des franchissements validés, accompagne chaque voiture dans `race`. Avec la géométrie, il permet de distinguer les branches d’un croisement et de confirmer un changement de tête. La page conserve les réglages de voix sur l’appareil. La démo fonctionne aussi avec le flux public fermé.

## Catalogue des événements

Les messages WebSocket portent `type` et `t` en millisecondes. Les formes exactes sont dans [messages.ts](../server/protocol/messages.ts), [placementMessages.ts](../server/protocol/placementMessages.ts) et [hybridSlingshot.ts](../server/protocol/hybridSlingshot.ts). Les gardes sont dans [GameServer](../server/net/GameServer.ts), [tableCommands](../server/net/tableCommands.ts), [playerCommands](../server/net/playerCommands.ts) et [ozCommands](../server/net/ozCommands.ts).

### Table vers serveur · `/ws/table`

| Messages | Champs principaux | Contrôles |
| --- | --- | --- |
| `SetTheme`, `RaceSettings` | `theme`, `difficulty`, `lapsToWin`, `sessionMaxSeconds` | Thème connu et réglages conformes aux règles de la séance. |
| `StartGame`, `StartPreset`, `StartVsCpu` | `mode` pour `StartGame` | Phase et disponibilités de la séance. Le clavier exige les outils de développement. |
| `SetSeatDevice`, `SetWiimote`, `ConfirmSetup` | `seat`, `device`, `team`, `number` | Poste et appareil valides. La préparation attend les postes requis. |
| `MapDivider`, `StrokeDraw`, `GenerateTrack`, `BeginRace` | Ancres `a/b`, `creator`, points `pts` | Phase, géométrie, tracés des équipes et présentation du départ. |
| `PilotInput`, `ToggleDriveMode`, `PadHold`, `Power` | `team`, `steer`, `throttle`, `role`, `on` | Poste local pour la direction, la réparation et POWER. POWER est une commande copilote. |
| `PilotDrift` | `gesture`, `action` (`start`, `aim`, `end`), `at` pour la prise et le glissé | Réception table. Le serveur cible la voiture proche du point de départ. Le braquage de son poste téléphone charge le drift. |
| `Slingshot`, `SlingshotFork`, `BoostGate`, `BorderPull` | Contacts, identifiant et version de fourche, traction, équipe | Bonus armé, contacts et geste valides selon l’action. |
| `TangiblePrepare`, `TangiblePlacementCancel`, `TangibleRemoved`, `TangibleTouchPlaced` | `id`, `token`, `a`, `b` | En mode tactile, le dépôt annonce ou range l’objet. La table peut annuler sa propre attente et vérifier les deux contacts d’une pose annoncée. |
| `StartTutorial`, `TutorialSkip`, `TutorialRace` | `mode`, `team` | Phase et étape du tutoriel. |
| `StartScenario`, `ScenarioControl`, `ScenarioAnswer` | `id`, `mode`, `action`, `team`, `level`, `text`, `choice` | Scénario, action et réponse attendus. |
| `Pause`, `Reset`, `NewGame` | Aucun champ métier | Phase et transition de la séance. |
| `StartTangibleTest`, `TestToggle` | `flag`, `on` | Outils de développement activés. |

### Pilote vers serveur · `/ws/player`

| Messages | Champs principaux | Contrôles |
| --- | --- | --- |
| `Join`, `Leave` | `room`, `seat`, `token`, `name` | Séance, poste disponible ou droit de reprise, phase pour la libération. |
| `PilotInput`, `ToggleDriveMode`, `PadHold` | `steer`, `throttle`, `on` | Le serveur déduit le rôle et l’équipe de la place confirmée. |
| `ScenarioAnswer` | `choice` | Question active. L’équipe vient de la place. |
| `StartSolo`, `SetTheme` | `theme` | Réservés au parcours d’essai du pilote A. `SetTheme` exige le solo et les outils de développement. |

### Copilote vers serveur · `/ws/player`

| Messages | Champs principaux | Contrôles |
| --- | --- | --- |
| `Join`, `Leave` | `room`, `seat`, `token`, `name` | Mêmes règles de réservation que pour le pilote. |
| `Power`, `PadHold`, `ScenarioAnswer` | `on`, `choice` | L’équipe et le rôle viennent de la place. Le serveur applique les règles d’armement, de réparation et de scénario. |
| `TangiblePrepare`, `TangiblePlacementCancel`, `TangibleControl`, `TangibleRemoved` | `id`, `action` | Mode tactile et aucune autre annonce pour préparer. La place qui a annoncé peut annuler. Activation ou retrait d’un objet posé. |
| `SetAccessibility`, `RemotePlacement` | `on`, `requestId`, `target` | Place copilote. La pose exige le mode accessibilité et une cible validée par les règles du jeu. |
| `PhoneSlingshot` | `id`, `action`, `drag` | Fourche annoncée par la table, place de l’équipe, bonus et étape valides. |

### Console Oz vers serveur · `/ws/oz`

| Messages | Champs principaux | Contrôles |
| --- | --- | --- |
| `TangiblePlacementMode`, `TangiblePrepare`, `TangiblePlacementCancel` | `mode`, `id` | Mode manuel ou tactile. Annonce tactile d’un objet connu dans une phase autorisée. |
| `TangibleMoved`, `TangibleControl`, `TangibleRemoved` | `id`, `x`, `y`, `angle`, `active`, `action` | Pose directe uniquement en mode manuel. Identifiant, coordonnées et action contrôlés. |

### Messages communs et réponses WebSocket

| Message | Sens et destinataire | Champs principaux et conditions |
| --- | --- | --- |
| `Ping` | Table, pilote, copilote, Oz → serveur | `t` du client, y compris avant la réservation. |
| `Pong` | Serveur → émetteur | `t` serveur, `clientT` repris du `Ping`. |
| `State`, `PhaseChange`, `Feedback` | Serveur → interfaces de jeu | `state`, `phase/data`, ou `kind/x/y/team/itemKind`. La piste peut être omise entre deux versions. |
| `Joined` | Serveur → connexion joueuse | `seat` et jeton privé transmis à cette connexion. |
| `JoinRejected`, `Left` | Serveur → connexion joueuse | `reason` en cas de refus. Confirmation de sortie ou d’éviction. |
| `RemotePlacementResult` | Serveur → copilote demandeur | `requestId`, `ok` et motif en cas de refus. |
| `Emote` | Serveur → table et places visées | Pictogramme `emote`, `target`, horodatage. |
| `Ability` | Ancien type client, sans gestionnaire actuel | `kind`, `team`, `targetId`. Présent dans l’union pour compatibilité. |

### Spectateur · HTTP et SSE

| Événement | Sens | Champs et contrôles | Statut |
| --- | --- | --- | --- |
| `GET /api/spectator` | Spectateur → serveur | Code `room`, identité de bulletin facultative `voter`, mode `view`. Flux ouvert si la séance spectateur est active. | Existe |
| `viewer`, `race`, `phase`, `result`, `incident` | Serveur → spectateur | Identifiant du flux, état public horodaté, phase, gagnant, incidents publics. Géométrie à l’arrivée et aux changements de version. | Existe |
| `POST /api/spectator/emotes` et événement `emote` | Spectateur interactif → serveur → spectateurs, table et places visées | Identifiant du flux, pictogramme et cible autorisés. Cadence limitée, sans texte libre. | Existe |
| `POST /api/spectator/vote` | Spectateur interactif → serveur | Identifiant du flux, course, manche et choix prédéfini. Le serveur décide de l’effet à l’issue du vote. | Existe |
| `Join`, `PilotInput`, `Power`, poses et autres messages de jeu | Spectateur → serveur | Il faut repasser par `/play` et obtenir une place pour émettre ses commandes. Les jetons de place et entrées de pilotage sont exclus du flux SSE. | Interdit |
