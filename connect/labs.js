// What the dashboard and the connector both know about each lab. When a lab gains, loses or renames a chapter,
// this is the only file to change. `id` = the chapter id inside the lab, `name` = full name, `short` = board column.
// `img` = the picture without its size and extension (640, 1600, 2560 and 3840 pixels wide, .webp), `focus` = what stays in view when it is cropped.
// `phases` = the inquiry phases the dashboard counts by: name, first step, last step. `teaser` = a video to offer on the first page.
window.STEMVR_LABS = {
  oxygen: {
    n: 1, title: 'מחולל החמצן', subject: 'כימיה', color: '#E4572E', img: '/img/hd/oxygen', teaser: '/teasers/oxygen.mp4', focus: '26%',
    url: 'https://agafmop.github.io/oxygen-lab-vr/',
    ask: 'באיזו טמפרטורה נוצר הכי הרבה חמצן?', repeats: true,
    phases: [['הכנה', 0, 0], ['השערה', 1, 1], ['מדידה', 2, 3], ['ניתוח', 4, 4], ['יישום ומסקנה', 5, 7]],
    x: 'טמפרטורה (°)', y: 'חמצן (מ״ל)', chart: 'כמה חמצן נמדד בכל טמפרטורה', max: 3, unit: 'כוכבים',
    steps: [
      ['intro', 'פתיחה'], ['hypothesis', 'תדריך והשערה', 'השערה'], ['bench', 'הניסוי בידיים', 'ניסוי בידיים'],
      ['robot', 'רובי מריץ ניסויים', 'רובי מודד'], ['graph', 'הגרף והאנזים', 'גרף'], ['rescue', 'הצלת הבסיס'],
      ['life', 'מסדרון החיים'], ['end', 'סיכום'],
    ],
    badges: { scientistHands: 'ידיים של מדען', preciseReader: 'קוראים מדויקים', detective: 'בלשי מעבדה', scienceSense: 'חוש מדעי',
      o2Keepers: 'שומרי חמצן', stormCalm: 'קור רוח בסערה', lifeScience: 'מדע בחיים' },
  },
  stunt: {
    n: 2, title: 'פעלול אחרון', subject: 'פיזיקה', color: '#E5A100', img: '/img/hd/stunt', teaser: '/teasers/stunt.mp4', focus: '40%',
    url: 'https://agafmop.github.io/stunt-lab-vr/',
    ask: 'מה קורה למרחק הבלימה כשנוסעים מהר יותר?', repeats: true,
    phases: [['היכרות וחוקי ניוטון', 0, 6], ['תכנון והשערה', 7, 7], ['מדידה', 8, 8], ['ניתוח', 9, 10], ['יישום ומסקנה', 11, 13]],
    x: 'מהירות (קמ״ש)', y: 'מרחק בלימה (מ׳)', chart: 'מרחק הבלימה בכל מהירות', max: 3, unit: 'כוכבים',
    steps: [
      ['intro', 'פתיחה'], ['race', 'מבחן הקבלה', 'מרוץ'], ['cliff', 'מבחן הצוק', 'צוק'], ['belt', 'החוק הראשון: למה חגורה?', 'חוק 1'],
      ['force', 'החוק השני: כוח ומסה', 'חוק 2'], ['tyre', 'החוק השלישי: צמיג וכביש', 'חוק 3'], ['ice', 'בלימה על קרח', 'קרח'],
      ['plan', 'תכנון המחקר', 'תכנון'], ['strip', 'הניסוי המרכזי', 'ניסוי מרכזי'], ['graph', 'הגרף והגילוי', 'גרף'],
      ['surfaces', 'המשטחים', 'משטחים'], ['stunt', 'הצילום הגדול', 'צילום'], ['road', 'מהסט לכביש', 'כביש'], ['end', 'סיכום'],
    ],
    badges: {},
  },
  newton: {
    n: 3, title: 'גביע ניוטון', subject: 'פיזיקה', color: '#6D4BD8', img: '/img/hd/newton', teaser: '/teasers/newton.mp4', focus: '54%',
    url: 'https://agafmop.github.io/newton-cup-vr/',
    ask: 'אותה דחיפה, כדור כבד יותר. מה יקרה למהירות?', repeats: true, query: 'solo', resumes: false,
    phases: [['כניסה וחימום', 0, 1], ['מעבדה 1', 2, 2], ['מעבדה 2', 3, 3], ['מעבדה 3', 4, 4], ['יישום וסיכום', 5, 7]],
    x: 'מסה (ק״ג)', y: 'מהירות (מ׳/ש׳)', chart: 'מהירות הכדור לפי המסה', max: 0,
    steps: [
      ['lobby', 'כניסה לאולם', 'אולם'], ['warmup', 'חימום'], ['lab1', 'מעבדה 1: אותה דחיפה', 'מעבדה 1'], ['lab2', 'מעבדה 2: מה מאט את הכדור?', 'מעבדה 2'],
      ['lab3', 'מעבדה 3: מי דוחף את מי?', 'מעבדה 3'], ['tournament', 'טורניר'], ['duel', 'דו־קרב'], ['summary', 'סיכום'],
    ],
    badges: { 'fair-judge': 'שופט/ת הוגן/ת', physicist: 'פיזיקאי/ת', astronaut: 'אסטרונאוט/ית' },
  },
  evo: {
    n: 4, title: 'תעלומת היער הצהוב', subject: 'ביולוגיה', color: '#1F9D63', img: '/img/hd/evo', teaser: '/teasers/evo.mp4', focus: '49%',
    url: 'https://agafmop.github.io/evo-park-vr/',
    ask: 'מי נשאר ביער כשהסביבה משתנה, ולמה?', repeats: false,
    phases: [['תצפית בשטח', 0, 2], ['השערה', 3, 3], ['ניסוי: בצורת', 4, 4], ['ניסויי המשך', 5, 6], ['המלצה וסיום', 7, 8]],
    x: 'צבעים בהתחלה', y: 'חיפושיות אחרי 10 דורות', chart: 'כמה חיפושיות נשארו בבצורת', max: 0,
    steps: [
      ['0', 'מפלי התאומים', 'מפלים'], ['1', 'עיקול השרכים', 'שרכים'], ['2', 'מצוק הציד', 'מצוק'], ['3', 'קרחת הבצורת', 'קרחת'],
      ['4', 'מעבדה: בצורת', 'בצורת'], ['5', 'מעבדה: הגשם חוזר', 'גשם'], ['6', 'מעבדה: חילופי עונות', 'עונות'],
      ['7', 'המלצה לתמר', 'המלצה'], ['8', 'סיום ואתגרים', 'סיום'],
    ],
    badges: {},
  },
};
