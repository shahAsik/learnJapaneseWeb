import { shuffleArr, matchScope } from "../../utils/helpers.js";

export function buildShuffledQuestion(base) {
  const indexed = base.options.map((text, idx) => ({ text, isCorrect: idx === base.ans }));
  const shuffled = shuffleArr(indexed);
  return {
    ...base,
    options: shuffled.map(o => o.text),
    ans: shuffled.findIndex(o => o.isCorrect)
  };
}

function pickDistractors(pool, excludeFn, labelFn, count) {
  const seen = new Set();
  const res = [];
  for (const item of shuffleArr(pool)) {
    if (excludeFn(item)) continue;
    const lbl = labelFn(item);
    if (!lbl || seen.has(lbl)) continue;
    seen.add(lbl);
    res.push(lbl);
    if (res.length >= count) break;
  }
  return res;
}

export function makeGrammarQuestions(grammarTests, scope, onlyConjugation) {
  let pool = grammarTests.filter(q => matchScope(q.lesson, scope));
  if (onlyConjugation) {
    const conj = pool.filter(q => q.cat === "conjugation");
    pool = conj.length >= 4 ? conj : grammarTests.filter(q => q.cat === "conjugation");
  }
  if (!pool.length) pool = grammarTests;
  return shuffleArr(pool).map(q => buildShuffledQuestion({
    catLabel: q.cat === "conjugation" ? "Conjugation" : "Grammar",
    promptLabel: q.cat === "conjugation" ? "✍️ সঠিক রূপান্তর (Conjugation) বাছুন" : "🧩 শূন্যস্থান পূরণ করুন / সঠিক ব্যাকরণ বাছুন",
    lesson: q.lesson,
    jp: q.q_jp,
    romaji: q.q_romaji,
    bn: q.q_bn,
    options: q.options,
    ans: q.ans,
    exp: q.exp,
    tts: q.tts,
    listening: false
  }));
}

export function makeVocabQuestions(vocab, scope, mode) {
  let pool = vocab.filter(v => matchScope(v.lesson, scope) && v.bn && v.jp);
  if (pool.length < 4) pool = vocab.filter(v => v.bn && v.jp);
  const fullPool = vocab.filter(v => v.bn && v.jp);

  return shuffleArr(pool).map(v => {
    const meaningStr = `${v.bn} (${v.en})`;
    const jpStr = `${v.jp}${v.kanji && v.kanji !== v.jp ? " 【" + v.kanji + "】" : ""} — ${v.romaji}`;
    if (mode === "vocab_bn_jp") {
      const dist = pickDistractors(
        pool.length >= 12 ? pool : fullPool,
        x => x.id === v.id || x.jp === v.jp,
        x => `${x.jp}${x.kanji && x.kanji !== x.jp ? " 【" + x.kanji + "】" : ""} — ${x.romaji}`,
        3
      );
      return buildShuffledQuestion({
        catLabel: "Reverse Vocab",
        promptLabel: "🔄 অর্থ দেখে সঠিক জাপানি শব্দ + Romaji বাছুন",
        lesson: v.lesson,
        jp: v.bn,
        romaji: v.en,
        bn: "",
        options: [jpStr, ...dist],
        ans: 0,
        exp: `সঠিক শব্দ: ${v.jp} (${v.romaji}) — বাংলা উচ্চারণ: ${v.bn_pron || "-"} • অর্থ: ${v.bn} (${v.en})।`,
        tts: v.tts,
        listening: false,
        hideTopSpeak: true
      });
    }
    const dist = pickDistractors(
      pool.length >= 12 ? pool : fullPool,
      x => x.id === v.id || x.bn === v.bn,
      x => `${x.bn} (${x.en})`,
      3
    );
    const isListen = mode === "listening";
    return buildShuffledQuestion({
      catLabel: isListen ? "Listening" : "Vocabulary",
      promptLabel: isListen ? "🎧 অডিও শুনে সঠিক অর্থ বাছুন" : "📚 এই জাপানি শব্দের সঠিক অর্থ কোনটি?",
      lesson: v.lesson,
      jp: `${v.jp}${v.kanji && v.kanji !== v.jp ? " 【" + v.kanji + "】" : ""}`,
      romaji: `${v.romaji}${v.bn_pron ? " (" + v.bn_pron + ")" : ""}`,
      bn: "",
      options: [meaningStr, ...dist],
      ans: 0,
      exp: `${v.jp} (${v.romaji}) = ${v.bn} (${v.en}) • Lesson ${v.lesson}।`,
      tts: v.tts,
      listening: isListen
    });
  });
}

export function makeKanjiQuestions(kanji, scope) {
  let pool = kanji.filter(k => matchScope(k.lesson, scope));
  if (pool.length < 4) pool = kanji;
  const allWords = kanji.flatMap(x => x.words || []).filter(x => x.kana && x.romaji);
  const qs = [];

  shuffleArr(pool).forEach(k => {
    const distM = pickDistractors(
      kanji,
      x => x.id === k.id || x.en === k.en,
      x => `${x.bn} (${x.en})`,
      3
    );
    qs.push(buildShuffledQuestion({
      catLabel: "Kanji Meaning",
      promptLabel: "🈶 এই কানজির সঠিক অর্থ কোনটি?",
      lesson: k.lesson,
      jp: k.kanji,
      romaji: "",
      bn: k.radicals ? `Radicals: ${k.radicals}` : "",
      options: [`${k.bn} (${k.en})`, ...distM],
      ans: 0,
      exp: `${k.kanji} = ${k.bn} (${k.en})। মনে রাখার গল্প: ${k.story}`,
      tts: k.tts,
      listening: false
    }));

    if (k.words && k.words.length) {
      const w = k.words[Math.floor(Math.random() * k.words.length)];
      if (w.word && w.kana && w.romaji) {
        const distR = pickDistractors(
          allWords,
          x => x.kana === w.kana,
          x => `${x.kana} (${x.romaji})`,
          3
        );
        if (distR.length === 3) {
          qs.push(buildShuffledQuestion({
            catLabel: "Kanji Reading",
            promptLabel: "🈶 এই কানজি শব্দটির সঠিক উচ্চারণ (Reading) কোনটি?",
            lesson: k.lesson,
            jp: w.word,
            romaji: "",
            bn: w.meaning ? `অর্থ: ${w.meaning}` : "",
            options: [`${w.kana} (${w.romaji})`, ...distR],
            ans: 0,
            exp: `${w.word} → ${w.kana} (${w.romaji}) — ${w.meaning || k.bn}।`,
            tts: w.tts || w.kana,
            listening: false,
            hideTopSpeak: true
          }));
        }
      }
    }
  });
  return shuffleArr(qs);
}

export function generateQuizQuestions({ vocab, kanji, grammarTests }, mode, scope, count) {
  function topUp(primary, fallback) {
    if (primary.length >= count) return primary.slice(0, count);
    const seen = new Set(primary.map(q => q.jp + "|" + q.catLabel));
    const merged = primary.slice();
    for (const q of fallback) {
      const k = q.jp + "|" + q.catLabel;
      if (seen.has(k)) continue;
      seen.add(k);
      merged.push(q);
      if (merged.length >= count) break;
    }
    return merged;
  }

  let list = [];
  if (mode === "grammar") {
    list = topUp(
      makeGrammarQuestions(grammarTests, scope, false),
      scope !== "all" ? makeGrammarQuestions(grammarTests, "all", false) : []
    );
  } else if (mode === "conjugation") {
    list = topUp(
      makeGrammarQuestions(grammarTests, scope, true),
      makeGrammarQuestions(grammarTests, "all", true)
    );
  } else if (mode === "vocab_jp_bn") {
    list = topUp(
      makeVocabQuestions(vocab, scope, "vocab_jp_bn"),
      scope !== "all" ? makeVocabQuestions(vocab, "all", "vocab_jp_bn") : []
    );
  } else if (mode === "vocab_bn_jp") {
    list = topUp(
      makeVocabQuestions(vocab, scope, "vocab_bn_jp"),
      scope !== "all" ? makeVocabQuestions(vocab, "all", "vocab_bn_jp") : []
    );
  } else if (mode === "listening") {
    list = topUp(
      makeVocabQuestions(vocab, scope, "listening"),
      scope !== "all" ? makeVocabQuestions(vocab, "all", "listening") : []
    );
  } else if (mode === "kanji") {
    list = topUp(
      makeKanjiQuestions(kanji, scope),
      scope !== "all" ? makeKanjiQuestions(kanji, "all") : []
    );
  } else {
    // Full JLPT Mock Exam: balanced mix + automatic top-up so exact count is ALWAYS met!
    const nG = Math.max(2, Math.round(count * 0.35));
    const nV = Math.max(2, Math.round(count * 0.30));
    const nK = Math.max(1, Math.round(count * 0.20));
    const nL = Math.max(1, count - nG - nV - nK);

    const gAll = makeGrammarQuestions(grammarTests, scope, false);
    const v1All = makeVocabQuestions(vocab, scope, "vocab_jp_bn");
    const v2All = makeVocabQuestions(vocab, scope, "vocab_bn_jp");
    const kAll = makeKanjiQuestions(kanji, scope);
    const lAll = makeVocabQuestions(vocab, scope, "listening");

    const v1Take = Math.ceil(nV / 2);
    const v2Take = Math.floor(nV / 2);
    const initial = [
      ...gAll.slice(0, nG),
      ...v1All.slice(0, v1Take),
      ...v2All.slice(0, v2Take),
      ...kAll.slice(0, nK),
      ...lAll.slice(0, nL)
    ];
    const leftovers = shuffleArr([
      ...gAll.slice(nG),
      ...v1All.slice(v1Take),
      ...v2All.slice(v2Take),
      ...kAll.slice(nK),
      ...lAll.slice(nL)
    ]);
    let combined = topUp(initial, leftovers);
    if (combined.length < count && scope !== "all") {
      const globalExtra = shuffleArr([
        ...makeGrammarQuestions(grammarTests, "all", false),
        ...makeVocabQuestions(vocab, "all", "vocab_jp_bn"),
        ...makeKanjiQuestions(kanji, "all")
      ]);
      combined = topUp(combined, globalExtra);
    }
    list = shuffleArr(combined);
  }
  return list.slice(0, Math.min(count, list.length));
}
