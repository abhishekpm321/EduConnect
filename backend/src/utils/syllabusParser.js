
const MODULE_HEADING =
  /^\s*(?:MODULE|UNIT)\s*[-:]?\s*(?:([1-9])|([IVX]+))\s*[:.\-–]?\s*(.*)$/i;

const romanToNumber = (roman) => {
  const values = {
    I: 1,
    V: 5,
    X: 10
  };

  let result = 0;

  for (let i = 0; i < roman.length; i++) {
    const current = values[roman[i]] || 0;
    const next = values[roman[i + 1]] || 0;

    if (current < next) {
      result -= current;
    } else {
      result += current;
    }
  }

  return result;
};

const cleanLine = (line) => {
  return line
    .replace(/[•●▪◦]/g, "")
    .replace(/\s+/g, " ")
    .trim();
};

const parseSyllabusText = (text) => {
  if (!text || typeof text !== "string") {
    return [];
  }

  const lines = text
    .split(/\r?\n/)
    .map(cleanLine)
    .filter(Boolean);

  const parsedModules = [];
  let currentModule = null;

  lines.forEach((line) => {
    const headingMatch = line.match(MODULE_HEADING);

    if (headingMatch) {
      const moduleNumber = headingMatch[1]
        ? Number(headingMatch[1])
        : romanToNumber(headingMatch[2].toUpperCase());

      if (moduleNumber < 1 || moduleNumber > 9) {
        return;
      }

      currentModule = {
        moduleNumber,
        title:
          headingMatch[3]?.trim() ||
          `Module ${moduleNumber}`,
        description: "",
        topics: [],
        order: moduleNumber
      };

      parsedModules.push(currentModule);
      return;
    }

    if (!currentModule) return;

    if (/^(?:page\s*)?\d+$/i.test(line)) return;

    if (line.length > 250) {
      currentModule.description +=
        (currentModule.description ? " " : "") + line;
      return;
    }

    currentModule.topics.push({
      title: line,
      description: "",
      subtopics: [],
      isImportant: false,
      order: currentModule.topics.length + 1
    });
  });

  return parsedModules;
};

module.exports = {
  parseSyllabusText
};
