const R={"Fruits & légumes":/pomme|poire|banane|orange|citron|carotte|courgette|tomate|salade|oignon|ail|patate|pomme de terre|fruit|légume|haricot|poireau|champignon|concombre|avocat/i,
"Boucherie & poisson":/poulet|boeuf|bœuf|steak|haché|jambon|saucisse|lardon|poisson|saumon|dinde|porc|merguez|thon/i,
"Frais & crèmerie":/lait|yaourt|fromage|beurre|crème|oeuf|œuf|gruyère|mozzarella|compote/i,
"Épicerie":/pâtes|riz|farine|sucre|huile|sel|conserve|sauce|céréale|biscuit|chocolat|café|thé|pain|semoule|purée|confiture|miel/i,
"Surgelés":/surgel|glace|frites|nuggets|pizza/i,
"Boissons":/eau|jus|soda|sirop|vin|bière|coca/i,
"Maison & hygiène":/papier|lessive|savon|shampo|dentifrice|éponge|sac|couche|lingette|liquide vaisselle|essuie/i};
const E={"🍎":"pomme","🍐":"poire","🍌":"banane","🍊":"orange|clémentine|mandarine","🍋":"citron","🍓":"fraise","🍇":"raisin","🍉":"past[eè]que","🍑":"pêche|abricot","🥕":"carotte","🥒":"courgette|concombre","🍅":"tomate","🥬":"salade|épinard","🧅":"oignon|échalote","🧄":"^ails?$","🥔":"patate|pomme de terre","🥦":"brocoli|chou","🍄":"champignon","🥑":"avocat","🌽":"maïs","🫑":"poivron","🍆":"aubergine","🥩":"boeuf|bœuf|steak|haché|porc|agneau","🍗":"poulet|dinde|nugget","🥓":"lardon|jambon|bacon","🌭":"saucisse|merguez","🐟":"poisson|saumon|thon|cabillaud","🌾":"farine|sucre|levure","🧂":"^sel$|poivre|épice","🫒":"huile|olive","🥛":"lait","🥚":"oeuf|œuf","🧀":"fromage|gruyère|mozzarella|emmental","🧈":"beurre","🍦":"yaourt|crème|glace","🍞":"pain|baguette|brioche","🥐":"croissant","🍝":"pâtes|spaghetti","🍚":"riz|semoule","🥫":"conserve|sauce|haricots","🍫":"chocolat","🍪":"biscuit|gâteau","🍯":"miel|confiture","☕":"café|thé","💧":"^eau","🧃":"jus|sirop","🥤":"soda|coca","🍷":"vin","🍺":"bière","🧻":"papier|essuie","🧴":"shampo|savon|lessive|vaisselle","🪥":"dentifrice","🍕":"pizza","🍟":"frites","🧊":"surgel"};
const emo=n=>Object.keys(E).find(k=>new RegExp(E[k],"i").test(n))||"🛒";
const rayon=n=>Object.keys(R).find(k=>R[k].test(n))||"Divers";
