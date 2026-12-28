# Garder le pilote engagé sur la table et le téléphone

Le [drift partagé](recette-pilote-performance.md) est le premier prototype jouable. Le signal et la réparation décrits ici restent des pistes distinctes.

Le premier parcours à essayer est **piloter au téléphone, lire la trajectoire sur la table**. Le téléphone conserve la direction pendant toute la course. La table montre la position de la voiture, les autres joueurs et la route qui change. Le scénario **Bonus : poulpe** permet déjà d’observer le passage d’un écran à l’autre quand l’image du téléphone est masquée.

Le geste à tester en roulant est **Signaler au copilote**. Le pilote garde la direction au pouce ou au gyroscope et touche une fois un grand bouton au bord de la table. Le prochain repère de la voiture clignote deux secondes sur la table, à la couleur et à la forme de l’équipe, et le copilote reçoit « Regardez le prochain repère ». Le pilote signale ainsi une zone où il a besoin d’aide, par exemple pour demander un boost avant un virage. Le repère vient de la progression de la voiture côté serveur. Un seul signal par équipe peut être affiché à la fois. Si la dalle est hors de portée, la même commande est disponible sur le téléphone. Elle ne modifie ni la trajectoire, ni le stock, ni les droits du copilote.

**Réparer sur la table** offre un second parcours, pendant une panne. Une clé de réparation apparaît près du bord du pilote, dans l’orientation de son poste. Le copilote maintient son propre bouton pendant que le pilote tient la clé de la table d’un doigt. Le téléphone peut rester en main et affiche l’état de réparation. La voiture s’immobilise déjà pendant la panne, ce qui donne au pilote le temps de changer de prise. Sur les feux de reprise, il revient à sa commande de direction.

| Tâche | Interface et territoire | Retour attendu |
| --- | --- | --- |
| Diriger et consulter l’état de sa voiture | Téléphone, territoire personnel du pilote | Direction continue, état de la voiture et progression de la réparation. |
| Repérer les obstacles et anticiper le prochain virage | Table, territoire partagé | Voiture d’équipe et obstacles lisibles depuis le bord du pilote. |
| Signaler une zone au copilote en continuant à diriger | Touche au bord de la table, direction au téléphone | Repère d’équipe sur la piste et consigne courte au copilote. |
| Demander la réparation à deux | Table, territoire du poste pilote, et bouton du copilote | La clé du pilote et le bouton du copilote indiquent chacun l’appui du partenaire. Le circuit montre la reprise. |
| Réparer depuis une position où la table est hors de portée | Téléphone, même commande de réparation | Même durée et même effet, y compris si le joueur change d’interface pendant la panne. |

## Intégration proposée

Ouvrir au pilote mobile une zone de réparation dédiée tant que sa voiture est en panne. La direction reste attribuée au poste téléphone. Les deux appuis possibles du pilote alimentent le même pad côté serveur. Un relâchement sur une interface laisse intact l’appui maintenu sur l’autre. Pause, coupure ou changement de poste effacent les appuis de l’interface concernée. La zone doit rester atteignable sans réduire l’espace de jeu du circuit ni gêner un geste du copilote.

## Essai à préparer sur la dalle

Faire jouer le même pilote et copilote dans les deux parcours, en alternant l’ordre entre équipages. Comparer **réparation sur téléphone** et **réparation sur table**, avec une panne au même endroit et les mêmes règles. Noter le temps entre panne et premier appui, le temps de réparation, les changements de prise du téléphone et les gestes involontaires. Relever aussi si le pilote retrouve sa voiture sur la table au déclenchement du poulpe. Tester joystick et gyroscope, des deux longs côtés, avec un joueur assis et un joueur debout. Le test doit établir si le geste rend la coordination visible et reste atteignable en jeu.

Pour **Signaler**, placer le même obstacle avant un virage et demander au pilote d’indiquer la zone sans ralentir. Comparer le geste sur la table au même bouton sur le téléphone. Relever les sorties de piste, la durée de la prise à une main, les déclenchements involontaires et le temps avant que le copilote repère la bonne zone. Écarter le geste en roulant si la prise à une main gêne régulièrement la conduite.
