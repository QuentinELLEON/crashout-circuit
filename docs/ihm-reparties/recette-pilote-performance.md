# Drift partagé, lisibilité et fluidité

## Ce qui se joue

Le pilote conduit au téléphone et prépare sa glisse sur la table. Lorsque l’anneau pointillé apparaît, il pose un doigt sur la voiture et glisse d’environ 42 px dans le repère logique de la table, vers l’intérieur du virage. Il garde le doigt posé et tourne dans le même sens au téléphone. La jauge de table se remplit en environ un quart de seconde. La glisse donne un léger décalage latéral et une relance d’environ une seconde. Lever le doigt avant la fin annule la prise.

La voiture touchée détermine l’équipe. Le geste de table peut être initié par n’importe qui, mais seule la direction fraîche du poste pilote associé charge la jauge. La prise dure au plus 1,45 s et la relance réussie impose 2,5 s de reprise. Le bonus armé et la pose d’un tangible gardent la priorité. Le drift est disponible en course normale et en VS CPU du côté du pilote humain connecté par téléphone.

**Réglages → Regarder la table** garde le volant, le tour, la vie et l’état du turbo sur le téléphone. Le joystick fonctionne en portrait dans cette vue. Le gyroscope conserve son orientation paysage et son étalonnage.

## Essai guidé D1

1. Depuis la table, ouvrir **Scénarios → Démonstration → D1 · Drift sur table et téléphone**. Scanner le QR **Pilote Cyan** avec le téléphone sur le même réseau, puis toucher **Lancer l’essai drift**. La vue table s’ouvre sur le téléphone pour garder le joystick accessible en portrait.
2. Une fois le cercle visible, toucher la voiture Cyan puis glisser sur un côté. Le téléphone confirme d’abord le contact, puis indique le sens et affiche la charge. Garder le doigt sur la table en tournant au téléphone.
3. La relance issue du vrai geste valide l’exercice. La voiture revient sur la piste après une sortie pour permettre un autre essai. La prise guidée est élargie à 56 px logiques et reste ouverte jusqu’à 2,2 secondes.

La zone de boost a désormais une bordure d’équipe et des chevrons qui indiquent le sens de course. Un passage allié consomme la zone, donne une impulsion visible immédiatement et déclenche une traînée, un anneau et un son. Le téléphone ajoute un libellé et une vibration si elle est disponible. La vitesse retombe progressivement. Les accélérations simultanées conservent le gain le plus fort. Les réglages de mouvement réduit gardent les informations de jeu avec des effets atténués.

## Audit de lisibilité

| Écran ou interaction | Observation et suite |
| --- | --- |
| Accueil de la table | Le logo retourné recouvrait le bouton **Clavier** en développement. Les deux logos s’adaptent maintenant à la hauteur du menu, y compris avec le tutoriel actif. |
| Préparation de la table | Les statuts d’attente pouvaient devenir presque invisibles entre deux pulsations. Le texte garde son contraste. Les QR individuels restent proches des boutons de poste. La carte d’un pilote connecté annonce le partage volant et drift. |
| Création et départ | Vérification automatisée des phases, des ancres P1/P2 et de la révélation dans les six thèmes. Pour un premier équipage, expliquer depuis quel côté lire les consignes et mesurer le temps entre la fin du tracé et le premier appui sur le départ. |
| Table en course | L’anneau et la jauge rendent la prise visible près de la voiture. La zone prête et la relance active ont des silhouettes distinctes. Sur une dalle réelle, vérifier la lecture de la jauge lorsque le doigt masque la voiture et lorsque les deux voitures se croisent. |
| Téléphone pilote | La vue table réduit les informations concurrentes, permet de tenir le téléphone d’une main en portrait et conserve le retour de vie et de turbo. Le zoom, le cadrage et le cap restent liés à la vue 2D. |
| Téléphone copilote | Le pad de traction s’affiche à l’armement et son libellé d’action attend une fourche disponible. Le mode accessible présente la carte et les objets à placer. En portrait il invite à tourner le téléphone. Vérifier la place laissée aux commandes en paysage sur les petits écrans. |
| Pause, panne, fin de manche | La pause et le nom de l’équipe gagnante sont lisibles des deux côtés. Le téléphone réserve son message à la réparation ou à la pause pendant l’interruption. En recette, vérifier à quelle distance les équipages discernent encore les feux de reprise et les états de réparation. |
| Spectateur et exploitation | Le QR **Spectateurs** est repérable en préparation au milieu des quatre postes. Les réglages hôte restent dans un menu dédié. Le contrôle automatique des vues et du flux public couvre la régression liée au moteur partagé. |

## Fluidité et mémoire

- La recherche de chaussée compare des distances au carré pendant le parcours et calcule une seule racine. Sur 60 000 requêtes alternant un anneau et un circuit en huit de 256 points, la médiane locale est passée de **520 ms à 71 ms** sur huit mesures par version. Les segments, projections et largeurs ont été comparés sur 20 000 requêtes. La mesure porte sur cette fonction serveur.
- Un WebSocket dont la file dépasse 128 Kio saute les images d’état intermédiaires et reçoit la géométrie la plus récente dès que sa file se vide. Une file au-delà de 512 Kio entraîne une reconnexion. La recette simule 120 versions écartées et vérifie la reprise avec la bonne piste.
- Un essai local de 36 départs simulés et 8 640 pas de physique a envoyé 26 358 messages sur six WebSockets. Entre les séries, après collecte mémoire forcée, le tas mesuré est resté entre 10,9 et 12,34 Mio. La mesure concerne le processus serveur dans cet essai synthétique.
- Les thèmes de table concernés et le plan du téléphone réutilisent leurs tampons Canvas à taille constante, même si la piste se déforme. La sortie de la vue 3D libère les objets et le contexte WebGL quand l’écran est démonté. Les mises à jour réseau ordinaires évitent de réécrire les réglages de table.

## Recette sur dalle et pistes suivantes

1. Démarrer une course rapide avec un poste pilote téléphone. Faire quelques tours au joystick en vue table, puis reproduire trois entrées du même virage au gyroscope. Inclure les deux longs côtés de la table et un virage hors de portée.
2. Noter la réussite du drift, le nombre de mains nécessaires, les sorties de piste et les gestes involontaires. Essayer aussi une relâche anticipée et un boost de copilote dans le même virage. Si l’atteinte du kart gêne, comparer l’ouverture de la prise à 42 et 56 px logiques avant de changer la physique.
3. Enchaîner quinze minutes avec deux téléphones, des retours accueil-course, des changements de caméra et plusieurs déformations. Contrôler les temps d’image lents et la mémoire après chaque retour à l’accueil. Les mesures de bout en bout sur la dalle et les vibrations réelles restent à relever sur place.

| Autre piste pour le pilote | Répartition et contrainte |
| --- | --- |
| **Point de corde** | Depuis sa voiture, le pilote indique la corde du virage par un glissé court sur la table. Le volant valide ensuite le passage dans un couloir projeté. Le geste peut être terminé avant le virage si tenir le contact s’avère difficile. |
| **Aspiration** | Le pilote sélectionne un sillage visible depuis sa voiture sur la table et le suit au volant pendant un court instant. À essayer après la glisse, car la proximité de deux voitures rend la sélection plus ambiguë. |
| **Relance depuis le bord** | Une zone personnelle permet de lancer un freinage court à une main. Le pilote tourne puis remet les gaz au téléphone. La zone résout la portée de la dalle au prix d’un espace permanent par poste. |
