// As palavras de cada ano. Para acrescentar um ano, é só pôr mais uma linha aqui: a página se arruma sozinha.
//
// O que se aprende não se desaprende: cada ano soma com os anteriores. Por isso palavra repetida pode ficar na lista,
// ela só conta na primeira vez que aparece.
export const yearData = {
  2015: ["I", "Love", "Apple", "You", "Red", "Blue", "Pink", "Green"],
  2022: ["Apple", "Banana", "Orange", "Grape", "Pineapple", "Foot", "Hand", "Numbers", "Air"],
  2023: ["Dog", "Cat", "Bird", "Fish", "Turtle", "Rabbit", "Hamster", "Guinea Pig", "Parrot", "Mouse", "Hand", "Numbers", "Air"],
  2024: ["Dog", "Cat", "Bird", "Fish", "Turtle", "Rabbit", "Car", "Hand", "Bicycle", "Motorcycle", "Bus", "Truck", "Train", "Airplane", "Numbers", "Air", "Boat", "Helicopter", "Subway", "Us", "They", "Tree", "Chair", "Fan", "Computer", "Door", "Television", "How", "Where", "People", "Person", "Laptop", "Padlock", "Garden", "Gate", "Am", "Be", "Light", "Table", "Foot", "Shoes", "Glass", "Hair", "Head", "Finger"],
};

// Depois de 2024 a lista não cabe mais num arquivo: aqui vai só o número redondo que já passou. Para atualizar, troque o de "today".
// Na sala, palavras comuns do inglês (comuns.js) ocupam o lugar das que eu não anotei.
export const mais = { 2025: 4000, today: 7000 };

// Uma frase por ano, sobre o que entrou naquela vez.
export const notes = {
  2015: "I, you, love, an apple and four colours. That was all of it.",
  2022: "Seven years later: four fruits, a hand, a foot, numbers and air.",
  2023: "Ten new words. Every one of them is an animal.",
  2024: "Ten ways to get around, and they no longer fit on the TV.",
  2025: "I stopped writing them down. Common English words stand in for mine.",
  today: "Still learning, and now they barely fit in the room.",
};

const chave = (p) => p.trim().toLowerCase();

/** Lista sem repetição, na ordem em que aparece, sem as que já estavam em `antes`. */
export function novas(lista, antes = new Set()) {
  const vistas = new Set(antes), saida = [];
  for (const p of lista) { const k = chave(p); if (k && !vistas.has(k)) { vistas.add(k); saida.push(p.trim()); } }
  return saida;
}

/** [{ ano, novas, total }], em ordem, já somando. */
export function anos(dados = yearData) {
  const sei = new Set();
  return Object.keys(dados).map(Number).sort((a, b) => a - b).map((ano) => {
    const lista = novas(dados[ano], sei);
    for (const p of lista) sei.add(chave(p));
    return { ano, novas: lista, total: sei.size };
  });
}

/** A história inteira: os anos com lista e, depois deles, os que só têm um "mais de tantas". */
export const historia = () => [...anos(), ...Object.entries(mais).map(([ano, total]) => ({ ano: Number(ano) || ano, novas: [], total, mais: true }))];
