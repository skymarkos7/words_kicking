# Words Kicking

As palavras em inglês que eu sei que sei, quicando dentro de uma TV velha.

Cada ano tem mais palavras: 8 em 2015, 16 em 2022, 26 em 2023, 61 em 2024. Elas se batem, batem na borda e mudam de cor, como o logotipo do DVD. Em 2024 já não cabem na tela e saem quicando pela sala. Em 2025 são mais de 4 mil, hoje mais de 7 mil, e elas viram uma nuvem girando em volta da TV.

**Ver: [words.marcos7.dev](https://words.marcos7.dev/)**

[![A TV começa em 2015 com oito palavras. A cada ano entram mais, até que em 2024 elas estouram para fora da tela e uma acerta o canto perfeito](docs/palavras.gif)](https://words.marcos7.dev/)

## O que dá para fazer

- **Trocar de ano** no gráfico, nas caixas ao lado da TV ou com as setas. No gráfico, até 2024, cada risco é uma palavra.
- **Chutar uma palavra** com um clique, ou digitando ela. Digite uma que não está na sala e a TV responde.
- **Esperar o canto perfeito.** Quando uma palavra vai acertar o canto da tela, a sala segura a respiração. Às vezes ela erra por pouco.
- **Gravar o seu disco**, em "you": escreva as palavras que você sabe e veja quantas são. A lista fica no seu navegador, e dá para copiar.
- **Ligar o som**: cada cor é uma nota, e a palavra chutada é falada em inglês.
- Clicar no abajur. Espaço pausa.

## Atualizar o de hoje

Depois de 2024 as palavras não cabem mais numa lista, então ficou só o número redondo que já passou. É trocar o de `today`:

```js
export const mais = { 2025: 4000, today: 7000 };
```

Na sala, palavras comuns do inglês ocupam o lugar das que eu não anotei. Elas estão em [`js/comuns.js`](js/comuns.js), que tem 7 mil. Para passar disso, acrescente mais nessa lista.

Quando um ano fechar, ele ganha a linha dele, antes de `today`: `2026: 9000`. As listas até 2024 estão no mesmo arquivo, e palavra repetida só conta uma vez. O gráfico e a contagem se arrumam sozinhos.

As caixas da pilha fazem parte da foto da sala, então os anos depois de 2024 aparecem no gráfico, mas não ganham caixa.

## Rodar

Não tem build nem dependência. Basta servir a pasta:

```
python3 -m http.server 8080
```

E os testes da física e das listas (Node 20 ou mais novo):

```
node --test testes/*.test.js
```

## Como a sala funciona

A sala foi modelada em Python, no Blender, e fotografada quatro vezes: só com o abajur, só com a luz da rua, só com a TV e só com as palavras de fora. Luz se soma, então a página acende cada foto com a força e a cor da hora. É por isso que uma palavra rosa que encosta na borda deixa a moldura da TV rosa.

| Arquivo | O que faz |
| --- | --- |
| `js/palavras.js` | as listas de cada ano |
| `js/fisica.js` | batidas, paredes e a caça ao canto |
| `js/comuns.js`, `js/nuvem.js` | as milhares de palavras comuns, e o lugar de cada uma em volta da TV |
| `js/letras.js` | desenha cada letra uma vez e a deixa nítida em qualquer tamanho |
| `js/cena.js`, `js/sombras.js` | a sala, a tela da TV e as letras de acrílico, em WebGL puro |
| `js/plana.js` | a mesma sala para navegador sem WebGL |
| `js/pagina.js` | junta tudo |
| `ferramentas` | a sala em 3D e como refazer as fotos |

Com "reduzir movimento" ligado no aparelho, a página abre parada e sem tremores.

## Como era

A primeira versão foi feita entre 10 e 13 de fevereiro de 2024. O README dela dizia: *"Este projeto tem o objetivo de demonstrar de forma divertida um overview das palavras que 'Eu sei que sei' do vocabulário inglês. Também apresentando uma noção do tamanho desse vocabulário ao longo do tempo."* Ela continua inteira em [`origem`](origem/).

<img width="520" alt="A primeira versão: palavras pretas e coloridas soltas num fundo branco, e os anos num menu embaixo" src="docs/como-era.png">

## Licenças

As letras Archivo e VT323 estão sob a SIL Open Font License, e a Permanent Marker, usada na caixa "you", sob a Apache 2.0. Os textos estão junto das fontes. As palavras comuns vêm do [SCOWL](http://wordlist.aspell.net), de Kevin Atkinson, com a licença em [`js/comuns-licenca.txt`](js/comuns-licenca.txt).
