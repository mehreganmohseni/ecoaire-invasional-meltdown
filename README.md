# Invasional meltdown: one name, three readings

**Open the app: https://mehreganmohseni.github.io/ecoaire-invasional-meltdown/**

An interactive comparison of how three freshwater studies interpret, measure and test the same hypothesis from invasion biology, the invasional meltdown hypothesis. Every statement and number taken from the papers can be traced back to the original passage and page.

Built by Mehregan Nazarmohsenifakori for the EcoAIRE candidate screening task (TIB, Ref. 44/2026).

## Hypothesis and studies

The invasional meltdown hypothesis says, in short, that non-native species can help further non-native species to invade or increase their impact. The app uses the definition from the [Hi Knowledge network](https://v2020.hi-knowledge.org/invasion-biology/).

| Study | What it tested | What it measured | Coded by Hi Knowledge as |
|---|---|---|---|
| Kobak et al. 2014 | Do zebra mussels shelter an invasive amphipod from fish? | Amphipods eaten, out of ten, after 24 hours | Supported |
| Beggel et al. 2016 | Do an invasive amphipod and an invasive fish together harm a native amphipod? | Percentage of amphipods eaten in 3 hours | Supported |
| Wundrow et al. 2012 | Do two invasive water plants help each other? | Establishment and growth of the plants | Undecided |

**Main message:** the three studies do not simply disagree. They test different parts of the same hypothesis, so the answer depends on the definition.

## Methodology

**1. Choosing the hypothesis and the papers.** I started from the Hi Knowledge spreadsheet for the invasional meltdown hypothesis, which has 208 entries, 47 of them for freshwater. I chose three open access freshwater studies that look at different kinds of interaction: one-way help between invaders, combined harm to a native species, and mutual help between invaders. They also differ in how Hi Knowledge coded them (two "Supported", one "Undecided").

**2. Extracting the content.** Each paper was described with the same four parts:

- **Hypothesis:** how the authors define the idea and what they actually test
- **Operationalization:** what was changed, what was measured and how the study was designed
- **Context:** species, setting and duration
- **Evidence:** the reported results and the authors' own conclusion

**3. Keeping the source visible.** The extraction is based on 33 original passages, each stored with its section and page. Every statement and number taken from the papers links to its passage. The quoted passages were compared with the text of the PDFs by an automated check, and I read and reviewed the extracted content of all three papers.

**4. Comparing the studies.** Each difference was given one type:

- **Meaning:** the studies make different claims under the same hypothesis name
- **Measurement:** the studies use different variables, units or time spans
- **Context:** the ecological or experimental conditions differ and affect what can be concluded

My interpretation is stored in a separate file and marked as such in the app, so it is not mixed with what the papers say.

**Limits.** Three studies cannot show whether the hypothesis is true in general. The results are shown as reported and were not recalculated. Because the studies use different measures, their numbers should not be compared directly with each other.

## Extracted data

All extracted and processed material is in the [`data`](data) folder, as plain JSON:

| File | Content |
|---|---|
| [`studies.json`](data/studies.json) | What the papers say: references, species, the four parts (hypothesis, operationalization, context, evidence), reported values, the Hi Knowledge coding and the 33 original passages with section and page |
| [`interpretation.json`](data/interpretation.json) | My interpretation: which study tested which claim, the six differences and the main message, each linked to the passages behind it |
| [`diagrams.json`](data/diagrams.json) | The "Who affects whom" diagrams: species, relations and the passages behind each arrow |

## Code and running it locally

The app is plain HTML, CSS and JavaScript, with no framework and no build step. [`index.html`](index.html) holds the page structure, [`style.css`](style.css) the design, and [`app.js`](app.js) loads the JSON files and builds the page.

The data files are loaded by the browser, so the app needs a local web server. Opening `index.html` directly will not work.

```
git clone https://github.com/mehreganmohseni/ecoaire-invasional-meltdown.git
cd ecoaire-invasional-meltdown
python3 -m http.server 8000
```

Then open http://localhost:8000 in a browser.

## Screenshots

One view from each section of the app. Click an image to see it in full size.

<table>
  <tr>
    <td width="50%" valign="top"><b>1. Hypothesis</b><br>The main question, a short answer and the definition<br><br><img src="screenshots/overview.png" alt="Start of the app with the main question, a short answer and the definition of the invasional meltdown hypothesis"></td>
    <td width="50%" valign="top"><b>2. Three readings</b><br>One tab per study, with a diagram of who affects whom<br><br><img src="screenshots/readings.png" alt="The reading Combined harm to a native species for Beggel et al. 2016, with a diagram of the round goby and two amphipod species"></td>
  </tr>
  <tr>
    <td width="50%" valign="top"><b>3. Comparison table</b><br>The three studies side by side, with filters<br><br><img src="screenshots/comparison.png" alt="Comparison table of the three studies with filters for rows and studies"></td>
    <td width="50%" valign="top"><b>4. Results</b><br>Charts, with the source panel open for one value<br><br><img src="screenshots/source-panel.png" alt="Result charts with the source panel open, showing the original passage from Kobak et al. 2014 with the value 37 highlighted"></td>
  </tr>
  <tr>
    <td width="50%" valign="top"><b>5. My interpretation</b><br>Which study tested which claim, and how the studies differ<br><br><img src="screenshots/interpretation.png" alt="Table of which study tested which claim, followed by cards that describe differences in meaning"></td>
    <td width="50%" valign="top"><b>6. Main message</b><br>The answer depends on the definition<br><br><img src="screenshots/main-message.png" alt="Main message card with the title The answer depends on the definition"></td>
  </tr>
</table>

## References

**Studies compared**

- Kobak J, Jermacz Ł, Płąchocki D (2014). Effectiveness of zebra mussels to act as shelters from fish predators differs between native and invasive amphipod prey. *Aquatic Ecology* 48: 397–408. https://doi.org/10.1007/s10452-014-9492-1
- Beggel S, Brandner J, Cerwenka AF, Geist J (2016). Synergistic impacts by an invasive amphipod and an invasive fish explain native gammarid extinction. *BMC Ecology* 16: 32. https://doi.org/10.1186/s12898-016-0088-6
- Wundrow EJ, Carrillo J, Gabler CA, Horn KC, Siemann E (2012). Facilitation and Competition among Invasive Plants: A Field Experiment with Alligatorweed and Water Hyacinth. *PLoS ONE* 7(10): e48444. https://doi.org/10.1371/journal.pone.0048444

All three papers are open access under a Creative Commons Attribution license. The passages quoted in the app remain the work of their authors.

**Hypothesis definition and coding**

- Hi Knowledge, Invasion Biology Hypothesis Network: https://v2020.hi-knowledge.org/invasion-biology/
- Hi Knowledge spreadsheet for the invasional meltdown hypothesis: https://v2020.hi-knowledge.org/invasion-biology/excel/Hi-K_Invasional_meltdown.xlsx

## Use of AI tools

I used Claude (Anthropic), in the chat app and as Claude Code in VS Code:

- **Choosing the hypothesis and papers:** Claude suggested several candidates for each. I reviewed them and made the final choice.
- **Reading and extraction:** I read the papers and noted the main points myself, then asked Claude to do the same. The two agreed on the main points, and Claude added some further ones. Claude then drafted the structured data files and ran the automated check of the quoted passages against the PDFs.
- **Comparison and interpretation:** I worked out the comparison and interpretation myself. Claude then helped me improve and refine them.
- **Code and documentation:** I used Claude Code to help write the code of the web app. Claude also helped draft this README.

I directed the work, decided what to include, and reviewed and tested the result. I am responsible for the final content.
