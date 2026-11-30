// Latin text helpers and the default altar-card texts.
// Runs in the browser (window.Latin) and in node (module.exports) for the self-check.
(function (root) {
  'use strict';

  const VOW = 'aeiouyæœáéíóúýàèìòùâêîôûäëïöüǽ';
  const isV = c => !!c && VOW.includes(c);
  const MUTE = 'bcdgptf', LIQ = 'lr';

  // Character offsets where a Latin word may be hyphenated (ecclesiastical rules, simplified):
  // V-CV, VC-CV, mute+liquid and "gn" go with the next syllable, x stays with the previous one.
  function breaks(word) {
    const w = word.toLowerCase(), u = [];
    for (let i = 0; i < w.length;) {
      const c = w[i], n = w[i + 1] || '', v = isV(c);
      let len = 1;
      if (v && ((c === 'a' && (n === 'e' || n === 'u')) || (c === 'o' && n === 'e'))) len = 2;          // diphthong
      else if (!v && n === 'u' && isV(w[i + 2]) && (c === 'q' || (c === 'g' && w[i - 1] === 'n'))) len = 2; // qu, ngu
      else if (!v && n === 'h' && 'cpt'.includes(c)) len = 2;                                         // ch ph th
      u.push({ i, v, s: w.substr(i, len) });
      i += len;
    }
    const out = [];
    let prev = -1;
    u.forEach((x, k) => {
      if (!x.v) return;
      if (prev >= 0) {
        const cons = u.slice(prev + 1, k);
        let at;
        if (!cons.length) at = x.i;
        else if (cons.length === 1) at = cons[0].s === 'x' ? x.i : cons[0].i;
        else {
          const a = cons[cons.length - 2].s, b = cons[cons.length - 1].s;
          const pair = (MUTE.includes(a) && LIQ.includes(b)) || (a === 'g' && b === 'n');
          at = cons[cons.length - (pair ? 2 : 1)].i;
        }
        out.push(at);
      }
      prev = k;
    });
    return out.filter(p => p >= 2 && w.length - p >= 2);
  }

  function hyphenate(text, sh = '­') {
    return text.replace(/[A-Za-zÀ-ÖØ-öø-ÿæœÆŒǽ]{5,}/g, wd => {
      let s = '', last = 0;
      for (const p of breaks(wd)) { s += wd.slice(last, p) + sh; last = p; }
      return s + wd.slice(last);
    });
  }

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // Markup: [words] -> red rubric in parentheses, + -> red cross, newline -> line break.
  function inline(text, o = {}) {
    let s = esc(text);
    if (o.hyph) s = hyphenate(s);
    return s
      .replace(/\[([^\]]*)\]/g, '<span class="rub">($1)</span>')
      .replace(/\+/g, `<span class="rub x">${o.cross || '✠'}</span>`)
      .replace(/\n/g, '<br>');
  }

  // "Deus, qui..." -> { cap: 'D', word: 'eus', rest: ', qui...' }
  function splitInitial(text) {
    const m = String(text).match(/^\s*([A-Za-zÀ-ÖØ-öø-ÿÆŒæœ])([A-Za-zÀ-ÖØ-öø-ÿæœ]*)([\s\S]*)$/);
    return m ? { cap: m[1].toUpperCase(), word: m[2], rest: m[3] } : null;
  }

  // ---- Default texts (Missale Romanum, public domain) ----
  const B = (type, text) => ({ type, text });
  function defaultSheets() {
    return [
      {
        name: 'Gospel side',
        panels: [{ blocks: [
          B('subtitle', 'Initium'),
          B('title', 'Sancti Evangelii'),
          B('subtitle', 'Secundum Joannem'),
          B('prayer', 'In principio erat Verbum, et Verbum erat apud Deum, et Deus erat Verbum. Hoc erat in principio apud Deum. Omnia per ipsum facta sunt: et sine ipso factum est nihil, quod factum est: in ipso vita erat, et vita erat lux hominum: et lux in tenebris lucet, et tenebræ eam non comprehenderunt. Fuit homo missus a Deo, cui nomen erat Joannes. Hic venit in testimonium, ut testimonium perhiberet de lumine, ut omnes crederent per illum. Non erat ille lux, sed ut testimonium perhiberet de lumine. Erat lux vera, quæ illuminat omnem hominem venientem in hunc mundum. In mundo erat, et mundus per ipsum factus est, et mundus eum non cognovit. In propria venit, et sui eum non receperunt. Quotquot autem receperunt eum, dedit eis potestatem filios Dei fieri, his, qui credunt in nomine ejus: qui non ex sanguinibus, neque ex voluntate carnis, neque ex voluntate viri, sed ex Deo nati sunt. [hic genuflectitur] ET VERBUM CARO FACTUM EST, et habitavit in nobis: et vidimus gloriam ejus, gloriam quasi Unigeniti a Patre, plenum gratiæ et veritatis.'),
        ] }],
      },
      {
        name: 'Center',
        panels: [
          { blocks: [
            B('prayer', 'Gloria in excelsis Deo. Et in terra pax hominibus bonæ voluntatis. Laudamus te. Benedicimus te. Adoramus te. Glorificamus te. Gratias agimus tibi propter magnam gloriam tuam. Domine Deus, Rex cælestis, Deus Pater omnipotens. Domine Fili unigenite, Jesu Christe. Domine Deus, Agnus Dei, Filius Patris. Qui tollis peccata mundi, miserere nobis. Qui tollis peccata mundi, suscipe deprecationem nostram. Qui sedes ad dexteram Patris, miserere nobis. Quoniam tu solus Sanctus. Tu solus Dominus. Tu solus Altissimus, Jesu Christe. Cum Sancto Spiritu + in gloria Dei Patris. Amen.'),
            B('verse', 'Munda cor meum, ac labia mea, omnipotens Deus, qui labia Isaiæ Prophetæ calculo mundasti ignito: ita me tua grata miseratione dignare mundare, ut sanctum Evangelium tuum digne valeam nuntiare. Per Christum Dominum nostrum. Amen.'),
            B('prayer', 'Credo in unum Deum, Patrem omnipotentem, factorem cæli et terræ, visibilium omnium, et invisibilium. Et in unum Dominum Jesum Christum, Filium Dei unigenitum. Et ex Patre natum ante omnia sæcula. Deum de Deo, lumen de lumine, Deum verum de Deo vero. Genitum, non factum, consubstantialem Patri: per quem omnia facta sunt. Qui propter nos homines, et propter nostram salutem descendit de cælis. [hic genuflectitur] Et incarnatus est de Spiritu Sancto ex Maria Virgine: ET HOMO FACTUS EST. Crucifixus etiam pro nobis: sub Pontio Pilato passus, et sepultus est. Et resurrexit tertia die, secundum Scripturas. Et ascendit in cælum: sedet ad dexteram Patris. Et iterum venturus est cum gloria judicare vivos et mortuos: cujus regni non erit finis. Et in Spiritum Sanctum, Dominum, et vivificantem: qui ex Patre, Filioque procedit. Qui cum Patre, et Filio simul adoratur, et conglorificatur: qui locutus est per Prophetas. Et unam, sanctam, catholicam et apostolicam Ecclesiam. Confiteor unum baptisma in remissionem peccatorum. Et exspecto resurrectionem mortuorum. Et vitam venturi sæculi. Amen.'),
            B('rubric', 'Sacerdos offerens hostiam super patenam dicit:'),
            B('prayer', 'Suscipe, sancte Pater, omnipotens æterne Deus, hanc immaculatam hostiam, quam ego indignus famulus tuus offero tibi Deo meo vivo et vero, pro innumerabilibus peccatis, et offensionibus, et negligentiis meis, et pro omnibus circumstantibus, sed et pro omnibus fidelibus christianis vivis atque defunctis: ut mihi, et illis proficiat ad salutem in vitam æternam. Amen.'),
          ] },
          { blocks: [
            B('rubric', 'Postea accipit calicem, et offert dicens:'),
            B('prayer', 'Offerimus tibi, Domine, calicem salutaris, tuam deprecantes clementiam: ut in conspectu divinæ majestatis tuæ, pro nostra et totius mundi salute, cum odore suavitatis ascendat. Amen.'),
            B('prayer', 'In spiritu humilitatis, et in animo contrito suscipiamur a te, Domine: et sic fiat sacrificium nostrum in conspectu tuo hodie, ut placeat tibi, Domine Deus.'),
            B('verse', 'Veni, sanctificator omnipotens æterne Deus: [benedicit oblata, prosequendo] et bene+dic hoc sacrificium, tuo sancto nomini præparatum.'),
            B('prayer', 'Qui pridie quam pateretur, [accipit hostiam] accepit panem in sanctas ac venerabiles manus suas, [elevat oculos ad cælum] et elevatis oculis in cælum ad te Deum Patrem suum omnipotentem, tibi gratias agens, bene+dixit, fregit, deditque discipulis suis, dicens: Accipite, et manducate ex hoc omnes.'),
            B('emphasis', 'HOC EST ENIM CORPUS MEUM.'),
            B('prayer', 'Simili modo postquam cœnatum est, accipiens et hunc præclarum Calicem in sanctas ac venerabiles manus suas: item tibi gratias agens, bene+dixit, deditque discipulis suis, dicens: Accipite, et bibite ex eo omnes.'),
            B('emphasis', 'HIC EST ENIM CALIX SANGUINIS MEI,'),
            B('note', 'NOVI ET ÆTERNI TESTAMENTI: MYSTERIUM FIDEI: QUI PRO VOBIS ET PRO MULTIS EFFUNDETUR IN REMISSIONEM PECCATORUM.'),
            B('note', 'Hæc quotiescumque feceritis, in mei memoriam facietis.'),
          ] },
          { blocks: [
            B('prayer', 'Suscipe, sancta Trinitas, hanc oblationem, quam tibi offerimus ob memoriam passionis, resurrectionis, et ascensionis Jesu Christi Domini nostri: et in honorem beatæ Mariæ semper Virginis, et beati Joannis Baptistæ, et sanctorum Apostolorum Petri et Pauli, et istorum, et omnium Sanctorum: ut illis proficiat ad honorem, nobis autem ad salutem: et illi pro nobis intercedere dignentur in cælis, quorum memoriam agimus in terris. Per eumdem Christum Dominum nostrum. Amen.'),
            B('rubric', 'Particulam ipsam immittit in calicem, dicens secrete:'),
            B('prayer', 'Hæc commixtio, et consecratio Corporis et Sanguinis Domini nostri Jesu Christi, fiat accipientibus nobis in vitam æternam. Amen.'),
            B('rubric', 'Ante sumptionem Sacramenti, inclinatus, dicit:'),
            B('prayer', 'Domine Jesu Christe, qui dixisti Apostolis tuis: Pacem relinquo vobis, pacem meam do vobis: ne respicias peccata mea, sed fidem Ecclesiæ tuæ; eamque secundum voluntatem tuam pacificare et coadunare digneris: Qui vivis et regnas Deus per omnia sæcula sæculorum. Amen.'),
            B('prayer', 'Domine Jesu Christe, Fili Dei vivi, qui ex voluntate Patris, cooperante Spiritu Sancto, per mortem tuam mundum vivificasti: libera me per hoc sacrosanctum Corpus et Sanguinem tuum ab omnibus iniquitatibus meis, et universis malis: et fac me tuis semper inhærere mandatis, et a te numquam separari permittas: Qui cum eodem Deo Patre et Spiritu Sancto vivis et regnas Deus in sæcula sæculorum. Amen.'),
            B('prayer', 'Perceptio Corporis tui, Domine Jesu Christe, quod ego indignus sumere præsumo, non mihi proveniat in judicium et condemnationem: sed pro tua pietate prosit mihi ad tutamentum mentis et corporis, et ad medelam percipiendam: Qui vivis et regnas cum Deo Patre in unitate Spiritus Sancti Deus, per omnia sæcula sæculorum. Amen.'),
            B('rubric', 'Ante benedictionem, inclinatus, dicit:'),
            B('prayer', 'Placeat tibi, sancta Trinitas, obsequium servitutis meæ: et præsta; ut sacrificium, quod oculis tuæ majestatis indignus obtuli, tibi sit acceptabile, mihique et omnibus, pro quibus illud obtuli, sit, te miserante, propitiabile. Per Christum Dominum nostrum. Amen.'),
          ] },
        ],
      },
      {
        name: 'Epistle side',
        panels: [{ blocks: [
          B('rubric', 'Sacerdos infundit vinum, postea aquam miscendam in calice benedicit, dicens:'),
          B('prayer', 'Deus, + qui humanæ substantiæ dignitatem mirabiliter condidisti, et mirabilius reformasti: [et infundens parum aquæ in calicem prosequitur] da nobis per hujus aquæ et vini mysterium, ejus divinitatis esse consortes, qui humanitatis nostræ fieri dignatus est particeps, Jesus Christus Filius tuus Dominus noster: Qui tecum vivit et regnat in unitate Spiritus Sancti Deus: per omnia sæcula sæculorum. Amen.'),
          B('rubric', 'Sacerdos lavat manus, id est, extremitates digitorum pollicis et indicis, dicens:'),
          B('prayer', 'Lavabo inter innocentes manus meas: et circumdabo altare tuum, Domine. Ut audiam vocem laudis: et enarrem universa mirabilia tua.'),
          B('verse', 'Domine, dilexi decorem domus tuæ: et locum habitationis gloriæ tuæ.'),
          B('verse', 'Ne perdas cum impiis, Deus, animam meam: et cum viris sanguinum vitam meam.'),
          B('verse', 'In quorum manibus iniquitates sunt: dextera eorum repleta est muneribus.'),
          B('verse', 'Ego autem in innocentia mea ingressus sum: redime me, et miserere mei.'),
          B('verse', 'Pes meus stetit in directo: in ecclesiis benedicam te, Domine.'),
          B('prayer', 'Gloria Patri, et Filio, et Spiritui Sancto. Sicut erat in principio, et nunc, et semper: et in sæcula sæculorum. Amen.'),
          B('note', 'In Missis pro Defunctis, et tempore Passionis in Missis de Tempore, omittitur Gloria Patri.'),
        ] }],
      },
    ];
  }

  const API = { breaks, hyphenate, esc, inline, splitInitial, defaultSheets };
  if (typeof module === 'object' && module.exports) module.exports = API;
  else root.Latin = API;
})(this);
