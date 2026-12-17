# ESTLC · Cycle 2 · Projet 1 — Faire décider le serveur avec Datalog

**Rôles, règles d'accès et destinataires d'une messagerie TCP**

- **Établissement :** École Supérieure de Transport, de Logistique et de Commerce (ESTLC — Université d'Ébolowa, Ambam)
- **Filière :** Génie Informatique des Systèmes Logistiques Intelligents
- **Auteur :** PETNGA NYA KENN BRAYAN (`23TLC014L`)
- **Supervision :** Pr. David Bromberg

---

## Présentation du projet

Ce projet met en œuvre un serveur de messagerie TCP en **Node.js** (`>= 22`) dont toutes les décisions d'autorisation et de calcul des destinataires sont confiées à une politique déclarative écrite en **Datalog**, évaluée par le moteur **Maelys Datalog** (`@maelys-dev/datalog` v0.27.1 en WebAssembly).

Les deux principes directeurs sont :
1. **Refus par défaut** : aucune action n'est exécutée sur le serveur sans une déduction positive de `allow(utilisateur, action, groupe, cible)` par le moteur.
2. **Séparation entre droit de publier et destinataires** : la règle `allow` décide si un utilisateur peut envoyer un message (`gbroadcast`), tandis que la règle `deliver` calcule la liste des destinataires qui doivent le recevoir.

---

## Fonctionnalités réalisées (Étapes 1 à 6)

1. **Multi-groupes et faits EDB (`server.js`, `domain.js`)**
   - Stockage des groupes indépendants dans une `Map` (`groups`) avec propriétaire, membres, rôles, invitations, bannissements, sourdines, réglages, messages et événements.
   - Génération dynamique des faits d'entrée via `factsFor(groupName, groups)`.

2. **Règles Datalog par commande (`chat.dl`, `domain.js`)**
   - Gestion du cycle de vie des groupes : `cgroupe`, `join`, `leave` (avec protection du propriétaire `owner`).
   - Consultations réservées aux membres : `members`, `msgs`, `states`.
   - Invitation (`invite`) et modération (`kick`, `ban`, `unban`) avec négation stratifiée `not(...)`.

3. **Intégration sur le serveur TCP (`server.js`)**
   - Validation syntaxique des messages JSON et contrôle des champs obligatoires (`CHAMPS`) avant tout appel au moteur (`invalid-json`, `invalid-request`).
   - Point unique de décision `policy.decide(request, facts)` dans `dispatch(...)`, avec application des effets d'état uniquement en cas d'accord.

4. **Rôles, hiérarchie de rangs et mise en sourdine (`chat.dl`, `domain.js`, `server.js`)**
   - Rangs numériques (`owner`: 3, `admin`: 2, `member`: 1) et relations déduites `higher_role`, `above`, `group_admin`.
   - Commandes `promote`, `demote`, `mute`, `unmute`, maintien du droit de publier pour les administrateurs/propriétaires, et format `{ name, role }` pour `members`.

5. **Réglages de groupe, capacité et blocages personnels (`chat.dl`, `domain.js`, `server.js`)**
   - Commande `set` et prédicat `setting/3` (`join`: `open|invite`, `send`: `all|admins`, `invite`: `all|admins`).
   - Limite de capacité à 3 membres (`capacity(3)`) via le comptage stratifié `count` (`size`, `has_room`).
   - Commandes personnelles hors groupe `block` / `unblock` : filtrage unidirectionnel dans `deliver(D)` et accusé `gbroadcast` sans compteur `count` pour préserver la confidentialité.

6. **Explication des refus, vérification à blanc (`can`) et empreinte (`reasons.js`, `server.js`)**
   - Traduction filtrée des obstacles `explainFalse` dans `reasonsFor` (`muted` sur `gbroadcast`, `rank-required` sur `kick`), sans fuite de données privées ni traces internes.
   - Commande `can` pour interroger la politique sans effet de bord.
   - Exposition de `policy.id` et `policy.fingerprint` au démarrage, dans `server-hello`, dans les réponses `denied` et dans les événements de `states`.

---

## Arborescence

```text
droits-datalog/
├── LISEZMOI.md                  # Consignes d'origine de l'archive de départ
├── README.md                    # Présentation du projet
├── package.json                 # Dépendances (@maelys-dev/datalog, mocha) et scripts npm
├── package-lock.json
├── rapport_projet1.pdf          # Rapport technique complet (21 pages)
├── rapport_projet1.tex          # Source LaTeX du rapport
├── logo_estlc.png               # Logo Université d'Ébolowa / ESTLC pour le rapport
├── src/
│   ├── client.js                # Client TCP de test
│   ├── common/policy/
│   │   ├── chat.dl              # Politique Datalog complète
│   │   ├── domain.js            # Déclaration des prédicats et atomes
│   │   ├── policy.js            # Interface Maelys Datalog WASM
│   │   └── reasons.js           # Traduction filtrée des refus
│   └── server/
│       └── server.js            # Serveur TCP local (127.0.0.1:7011)
└── test/unit/                   # 16 fichiers de tests unitaires Mocha (52 tests)
```

---

## Installation, exécution et tests

Prérequis : **Node.js 22** ou plus récent.

```bash
# Installer les dépendances verrouillées
npm ci

# Lancer les 16 suites de tests unitaires (52 tests)
npm test
```

Pour essayer les échanges TCP localement sur `127.0.0.1:7011` (`PORT` permet de changer le port) :

```bash
# Terminal 1 : démarrer le serveur
npm run serve

# Terminal 2 : envoyer un message en tant qu'Alice ou Carol
npm run client -- alice
npm run client -- carol
```

---

## Rapport du projet

- **Version PDF :** [`rapport_projet1.pdf`](./rapport_projet1.pdf)
- **Source LaTeX :** [`rapport_projet1.tex`](./rapport_projet1.tex) (accompagnée de [`logo_estlc.png`](./logo_estlc.png) pour compilation sous Overleaf / `pdflatex`)
