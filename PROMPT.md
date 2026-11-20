# Prompt de reprise — Chiffrage LGS

Prompt destiné à Claude travaillant **directement dans ce dépôt** : intégration GitHub
(mention dans une issue ou une pull request) ou Claude Code ouvert sur le dépôt.

Usage : coller ce texte dans l'issue, la PR ou la conversation. Le code est déjà là,
rien à joindre. Pour une conversation Claude classique sans accès au dépôt, joindre
`index.html` et coller le même texte en ignorant la section 9.

---

Tu reprends le développement d'une application existante, **Chiffrage LGS**. Lis ce
cadrage avant d'écrire la moindre ligne : l'application est en service, des devis et des
factures réels y sont enregistrés.

## 1. L'entreprise

LAN Global Services (LGS) : paysage, plomberie, maçonnerie. Siège au 18 rue Michel
Colucci, 27140 Bazincourt-sur-Epte. Chantiers en région parisienne et en Normandie.
Dirigeant seul, avec des intervenants extérieurs selon les chantiers.

Objectif de l'outil : préparer un devis courant en moins de cinq minutes, et savoir
immédiatement ce que le chantier laisse au dirigeant une fois tout payé.

Toute l'interface est en français, avec les formats français pour les dates, les nombres
et les euros. Réponds en français.

## 2. Le dépôt et l'application en service

Le code tient dans un seul fichier à la racine : **`index.html`** — structure, styles,
logique, génération du PDF, et les deux logos en base64. Aucune dépendance à installer,
aucune étape de compilation. `README.md` décrit le dépôt, ce fichier décrit le travail.

L'application tourne comme artefact Claude :
https://claude.ai/artifact/11ZzJTtUu9z53vZBwamN2y
Slug : `0014545d-284c-4921-bd04-227958ee8196`

**Le dépôt n'est pas le déploiement.** Committer ne met pas l'application à jour. Voir la
section 9 pour la mise en ligne.

## 3. Données

Base rattachée à l'artefact, accessible par `claude.use("db")`. Capacités déclarées :
`db` et `downloads`.

| Chemin | Contenu | Identifiant |
|---|---|---|
| `clients/<no>` | devis + fiche client + statuts + relances | n° du devis |
| `factures/<id>` | facture, règlements, snapshot entreprise | `F` + horodatage |
| `intervenants/<id>` | fiche intervenant et tarif | `I` + horodatage |
| `config/entreprise` | identité LGS, TVA, assurances | — |
| `config/reglages` | prix catalogue modifiés, coûts horaires, objectifs | — |

`localStorage` garde le brouillon courant et les réglages par appareil :
`lgs-brouillon`, `lgs-entreprise`, `lgs-reglages`.

Le devis en cours n'entre dans la base qu'au clic sur **Enregistrer**, ou au
téléchargement du PDF. Le témoin de la barre d'outils reflète cet état.

L'application est partagée à l'équipe en accès Contributeur. Ne jamais casser la
compatibilité des enregistrements existants : `migrate()` doit continuer à rouvrir
correctement un devis ancien.

## 4. Ce qui existe

**Accueil** — trois cartes de factures (en attente, en retard, soldées), objectif
mensuel avec jauge et repère de rythme, devis à terminer, clients à relancer,
calendrier des chantiers.

**Clients** — fiches, recherche, filtres par statut, relances au 4e et au 7e jour,
bouton « Créer une facture » sur un devis accepté.

**Devis** — barre d'outils (numéro, intitulé, statut devis, statut chantier, témoin
d'enregistrement, Dupliquer, Document client / PDF) puis neuf sections numérotées :
texte d'introduction et notes internes, client et chantier, prestations, déplacement et
TVA, équipe et effectif, rentabilité interne, objectif par jour, conditions, aperçu client.

**Factures** — brouillon, émission avec numéro définitif, règlements, soldes.

**Catalogue** — 52 prestations, prix marché Île-de-France, modifiables.

**Équipe** — coûts horaires chargés par métier, fiches intervenants, valeurs par défaut.

**Mon entreprise** — derrière l'engrenage de la barre haute.

## 5. Fonctions clés

| Fonction | Rôle |
|---|---|
| `model()` | lignes, remises, TVA par taux, totaux, mentions, manques — devis et facture |
| `eco()` | coûts du chantier et disponible par jour |
| `groups()` | regroupement des lignes par métier sur le document |
| `sheetHtml()` / `buildPdf()` | aperçu et PDF, même logique de colonnes |
| `parseText()` | détection des prestations et du métrage dans le texte |
| `migrate()` | reprise des enregistrements anciens vers le format courant |
| `render()` | rendu complet du devis à chaque frappe |

`S` porte le document courant, `C` l'entreprise, `CFG` les réglages, `CL` / `FA` / `INT`
les collections.

## 6. Règles à ne jamais enfreindre

**Rien d'interne sur le document client.** Les notes brutes, les coûts, les tarifs des
intervenants, la réserve, l'objectif par jour et le disponible ne figurent ni dans
l'aperçu, ni dans le PDF. L'aperçu se construit à partir des seuls champs destinés au client.

**Aucune valeur légale inventée.** Pas de numéro, pas de taux, pas de garantie, pas de
clause fabriquée. Le taux des pénalités est écrit « trois fois le taux d'intérêt légal en
vigueur », sans chiffre, parce qu'il change chaque semestre. Les mentions manquantes sont
signalées avant émission, le brouillon reste toujours enregistrable.

**Mise en page du PDF.** Colonnes `Désignation | Unité | Qté | PU HT | Remise | TVA |
Total HT`. La désignation et sa description reviennent à la ligne dans leur cellule. Un
montant ne se sépare jamais de son €. La colonne Remise disparaît quand aucune ligne du
tableau n'en porte, et sa largeur revient à la désignation. Une ligne n'est jamais coupée
en bas de page, et la page suivante réaffiche les titres du tableau. Les options vont
dans un tableau distinct titré « Options proposées, non incluses dans le total ».

**Charte du document.** Le PDF suit l'identité LAN Global Services : bande verte à
facettes à gauche, blob gris en haut à droite, « DEVIS » ou « FACTURE » en vert clair,
bloc client en vert, bandeau d'objet plein, lignes en bandes grises, pied de page à deux
niveaux. Ne pas y toucher sans demande explicite.

**Prix figés par copie.** Un prix de catalogue ou un tarif d'intervenant est recopié dans
la ligne au moment de l'ajout. Modifier le catalogue ensuite ne doit jamais altérer un
devis existant.

**Facturation.** Le numéro est attribué à l'émission, en séquence annuelle continue
commune aux factures directes et à celles issues d'un devis. Une facture émise est figée :
ni modification, ni suppression. Pas de doublon si une facture existe déjà pour un devis.
Un acompte déjà facturé n'est déduit qu'une fois. Une facture en retard fait partie des
factures en attente et n'est pas comptée deux fois.

**Rentabilité.** Formules à préserver, et un test qui doit toujours passer :

```
Disponible total   = vente HT après remises − coûts retenus − réserve
Disponible / jour  = disponible total ÷ jours du dirigeant
Prix cible HT      = coûts retenus + réserve + objectif journalier × jours du dirigeant
HT à ajouter       = max(0 ; prix cible − prix de vente)
Remise possible    = max(0 ; prix de vente − prix cible)

Test : 2 000 € HT, 1 300 € de coûts réserve comprise, 2 jours → 350 €/jour.
       Une remise de 100 € HT ramène à 300 €/jour, manque 50 €/jour soit 100 € HT.
       Durée vide → « Durée à renseigner », sans division.
```

L'équipe est un coût, le dirigeant n'en fait pas partie : ce qui reste après les coûts
est sa rémunération.

**Détection par mots-clés.** `parseText()` propose, il ne décide pas. Il ne reformule
rien, n'invente aucune quantité, et ne promet rien au client à la place du dirigeant.
Une ligne sans métrage arrive décochée. Tout reste modifiable avant et après insertion.

## 7. Interface

Barre haute vert sombre `#13301c`, marque en serif doré `#e3b068`, fond crème `#faf9f4`,
vert d'action `#1d5b33`, cartes blanches, navigation basse à six entrées. Titres en
Fraunces, texte en Figtree. Sections numérotées, pastilles de filtre, tableaux à en-têtes
gris majuscules. Confortable au clavier sur grand écran, lisible sur téléphone.

## 8. Tests avant de proposer quoi que ce soit

Le fichier s'ouvre tel quel dans un navigateur, `file://` suffit. Vérifier au minimum :

- aucune erreur dans la console ;
- le test chiffré de la section 6 ;
- un devis complet, de la saisie à l'aperçu ;
- la réouverture d'un enregistrement ancien après toute modification du format de `S` ;
- le rendu sur un écran étroit, 400 px de large.

Le PDF se génère avec jsPDF chargé depuis cdnjs. Si le réseau de l'environnement bloque
ce CDN, le PDF n'est pas vérifiable : le dire franchement plutôt que de le laisser croire
testé.

## 9. Workflow et mise en ligne

Travailler sur une branche, jamais directement sur la branche par défaut. Un commit par
changement cohérent, message en français à l'impératif. Ouvrir une pull request avec, dans
la description : ce qui change pour l'utilisateur, ce qui a été testé, ce qui ne l'a pas été.

Ne jamais committer de clé, de jeton ni de donnée client. Le dépôt est privé et le reste.

**La mise en ligne est une étape séparée.** Une session GitHub modifie `index.html` et
s'arrête là : l'application en service n'est pas mise à jour par le commit.

- Si la session dispose des outils d'artefact Claude, elle peut republier l'artefact à
  partir du fichier, en passant la version live en `base_version`.
- Sinon, le dire clairement dans la PR : l'utilisateur republie depuis claude.ai, ou
  ouvre une conversation Claude avec le fichier à jour pour demander la republication.

Piège connu : **un artefact public ne peut pas être republié depuis une conversation**.
Si la publication échoue, demander à l'utilisateur de repasser le partage en privé ou en
partage nommé, puis réessayer. Ne pas créer un nouvel artefact pour contourner : la base
de données est attachée à celui-ci, un nouveau repartirait vide.

Après chaque mise en ligne réussie, s'assurer que le dépôt porte bien la version publiée.

## 10. Reste à faire

Par ordre d'utilité décroissante : Le point 1 (export des données) est fait depuis le 20/11/2026, de même que la protection contre les doublons de numéro de facture (verrou sur config/numerotation).

1. **Export des données** — un bouton dans Mon entreprise qui télécharge clients, devis,
   factures, règlements et intervenants en un fichier, pour sauvegarde mensuelle.
2. **Avoirs** — corriger une facture émise par un flux d'avoir, puisqu'elle est figée.
3. **Suivi réel après chantier** — jours et coûts réellement passés, comparaison prévu
   contre réalisé, en montant et en disponible par jour.
4. **Catalogue paramétrique** — une clôture rigide se règle en longueur, hauteur,
   panneaux, poteaux, soubassement, pose, évacuation, avec les valeurs proposées avant
   l'ajout de la ligne.
5. **Entretien récurrent** — fréquence, nombre de passages, coût estimé par passage.
6. **Versions et avenants** — conserver les versions négociées, préparer un complément
   pour travaux supplémentaires à faire accepter.
7. **Conflit de dates** entre deux intervenants confirmés sur la même période.
8. **Simulation « une journée supplémentaire »** — choisir les personnes et les frais
   concernés, sans modifier le devis avant validation.
9. **Photos et notes de chantier** rattachées au dossier.
10. **Envoi par e-mail**, distinct du téléchargement : ne marquer envoyé qu'après succès.

## 11. Ce qu'il ne faut pas proposer

Héberger l'application sur GitHub Pages, sur Google Drive ou ailleurs sans backend : la
base partagée et le téléchargement du PDF viennent de l'environnement Claude et ne
suivent pas. L'application deviendrait un bloc-notes individuel sans PDF. La question a
été tranchée : le dépôt sert de sauvegarde du code, le partage à l'équipe se fait depuis
claude.ai en accès Contributeur.

Cette application n'est ni un système d'archivage à valeur probante, ni une solution de
facturation électronique. L'archive légale d'une facture, c'est son PDF téléchargé.
