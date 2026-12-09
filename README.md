# Chiffrage LGS

Application de devis et de facturation de LAN Global Services (LGS) — paysage, plomberie, maçonnerie.
Siège à Bazincourt-sur-Epte, chantiers en région parisienne et en Normandie.

Hébergée sur **GitHub Pages**, données partagées dans **Supabase**. Aucune dépendance à Claude.

## Fichiers

| Fichier | Rôle |
|---|---|
| `index.html` | toute l'application : écrans, calculs, aperçu, PDF, logos |
| `store.js` | couche de données : base partagée Supabase ou stockage local du navigateur |
| `config.js` | adresse et clé publique Supabase (à renseigner) |
| `supabase.sql` | création de la table et des règles de sécurité (à exécuter une fois) |
| `PROMPT.md` | cadrage pour reprendre le développement avec Claude |

Ce dépôt ne contient **aucune donnée client**. Elles sont dans Supabase.

## Deux modes

- **Local** (`config.js` vide) : chaque appareil garde ses propres données dans son navigateur.
  Rien n'est partagé entre collègues. Vider les données du navigateur efface tout.
- **Partagé** (`config.js` renseigné) : connexion par e-mail et mot de passe, mêmes devis,
  clients, factures et intervenants pour toute l'équipe, mise à jour en direct.

## Mise en place (une fois)

1. **Supabase** — créer un compte sur supabase.com, puis un projet (région Europe).
2. **Table** — SQL Editor > New query : coller `supabase.sql`, Run.
3. **Comptes** — Authentication > Users > Add user > Create new user : e-mail + mot de passe,
   « Auto Confirm User » coché. Un compte par membre de l'équipe.
4. **Inscription fermée** — Authentication > Sign In / Providers (ou Settings) :
   désactiver « Allow new users to sign up ». Sans cela, n'importe qui pourrait créer un compte.
5. **Clés** — Project Settings > API : copier « Project URL » et la clé **anon / publishable**
   dans `config.js`. Jamais la clé `service_role`.
6. **GitHub Pages** — Settings > Pages > Source : *Deploy from a branch*, branche `main`, dossier `/ (root)`.
   L'adresse publiée s'affiche au bout d'une minute.

## Sécurité

- La clé anon est publique par conception. La protection vient de la connexion obligatoire
  et de la règle `lgs_acces_equipe` (accès réservé aux comptes créés par vous).
- Avec GitHub Pages gratuit, le dépôt doit être **public** : le code, le catalogue de prix et les
  coordonnées de l'entreprise sont lisibles par tous. Les clients, devis et factures ne le sont pas.
- Quiconque a un compte voit toutes les données. Pas de droits par utilisateur.

## Sauvegarde

Les données sont dans Supabase, pas dans GitHub. Faire régulièrement : Supabase > Table Editor >
`lgs_docs` > Export to CSV. Les factures émises doivent aussi être conservées en PDF pendant dix ans.
Les projets Supabase gratuits sont mis en pause après une période d'inactivité : vérifier la
politique en vigueur sur supabase.com.

## À vérifier régulièrement

- Prix du catalogue et coûts horaires chargés.
- Taux des pénalités de retard : écrit « trois fois le taux d'intérêt légal en vigueur », sans valeur chiffrée.
- Mentions obligatoires avant émission d'une facture (SIRET, TVA, décennale).

Cette application n'est ni un archivage à valeur probante ni une solution de facturation électronique.

## Structure de `index.html`

| Zone | Contenu |
|---|---|
| `CATALOG` | catalogue des prestations, prix marché Île-de-France |
| `model()` | lignes, remises, TVA par taux, totaux, mentions légales |
| `eco()` | coûts du chantier et disponible par jour pour le dirigeant |
| `parseText()` | détection des prestations et du métrage dans le texte d'introduction |
| `sheetHtml()` / `buildPdf()` | aperçu écran et PDF |
| `initDb()` | abonnement aux collections `clients`, `factures`, `intervenants`, `config` |

Dépendances externes : jsPDF (cdnjs, pour le PDF) et supabase-js (jsDelivr, mode partagé seulement).
