'use strict';
// Le vocabulaire de la politique : à compléter au fil du projet 1.
// Chaque prédicat est décrit par [nom, nombre de termes, sorte] ; les sortes sont
// 'edb', 'policy-fact', 'idb' et 'query' (voir policy.js).
const DOMAIN = {
  name: 'chat',
  predicates: [
    // Le contrat avec policy.js : ces trois lignes ne changent pas.
    ['request', 4, 'edb'],   // request(utilisateur, action, groupe, cible)
    ['allow', 4, 'query'],   // allow(utilisateur, action, groupe, cible)
    ['deliver', 1, 'query'], // deliver(destinataire)

    // Les faits que votre serveur fournit. Ajoutez les vôtres.
    ['member', 2, 'edb'],    // member(groupe, utilisateur)
    ['group', 1, 'edb'],     // group(nom_groupe)
    ['role', 3, 'edb'],     // role(groupe,utilisateur,rôle)
    ['invited', 2, 'edb'],  //invited (group,utilisateur)
    ['banned', 2, 'edb'], //banned (group,utilisateur)
    ['muted', 2, 'edb'], // muted(groupe, utilisateur)
    ['rank', 2, 'policy-fact'], //rank(role,rank)
    ['higher_role', 2, 'idb'], // higher(role1,role2)
    ['above', 3, 'idb'],//above(groupe,utilisateur1,utilisateur2)
    ['group_admin', 2, 'idb'],//group_admin(groupe,utilisateur)
    ['setting', 3, 'edb'],//setting(groupe,reglage,valeur)
    ['blocked', 2, 'edb'],//blocked(bloqueur,bloque)
    ['size', 2, 'idb'],//size(groupe,nombre)
    ['capacity', 1, 'policy-fact'],//capacity(nombre)
    ['has_room', 1, 'idb'],//has_room(groupe)
  ],
  // Tous les symboles écrits entre guillemets dans chat.dl doivent figurer ici.
atoms: [
  '-', 'gbroadcast', 'cgroupe', 'join', 'leave',
  'owner', 'admin', 'member', 'members', 'msgs', 'states',
  'invite', 'kick', 'ban', 'unban', 'promote', 'demote',
  'mute', 'unmute', 'set','send', 'all', 'admins', 'open', 'block', 'unblock'
],
};

module.exports = { DOMAIN };
