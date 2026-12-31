// The words of the landing page that are data: the questions on the wall, the
// beats they belong to, and where the buttons lead. One file, read by the page
// (as a script) and by the unit tests (as a module).
//
// To change a question, its order or a beat's rows, change it here and nowhere
// else. `tools/check.sh` then says what no longer fits. The buttons' address
// (APP_URL) is also written in every page's top bar, because the text pages
// load no script: change it there too, and tests/data.test.js holds them equal.
(function () {
  'use strict';

  // True while any value below is a stand-in that has not been confirmed.
  // tests/data.test.js fails on it wherever a release is checked (RELEASE=1:
  // main, and a pull request marked ready), so a draft cannot be merged green.
  const DRAFT = false;

  // Where every button leads: the top bar's, the one inside each sign and the
  // one in the second section. The site has no page for a beat.
  // A placeholder, kept on purpose: the App Store answers 404 at this address
  // until the app's own address is known. Put that address here and in every
  // page's top bar before the domain is moved to this site.
  const APP_URL = 'https://apps.apple.com/app/id6747653382';

  // A beat: the questions it asks of every place (`asks`, as the list in the
  // second section names them) and one place's answers to them (`rows`, as an
  // opened sign shows them: question left, answer right). `place` is the
  // place's name, or null to show the rows as example answers with no place.
  //
  // The places and their answers are made up, and are meant to be: the page
  // names no real place and no city, so no currency but a bare "$". Before
  // adding a name, search for it; a name that is somebody's business goes.
  const BEATS = {
    'sit-and-talk': {
      asks: ['Time limit', 'Open until', 'Noise', 'Weekend seats'],
      place: 'The Slow Hour',
      rows: [['Time limit', 'None'], ['Open until', '1 am'], ['Noise', 'Quiet after 9'], ['Weekend seats', 'Easy before 8']],
    },
    badminton: {
      asks: ['Price', 'Booking', 'Indoor or outdoor'],
      place: 'Featherline Hall',
      rows: [['Price', '$18 an hour'], ['Booking', 'Online, same day'], ['Court', 'Indoor, six courts']],
    },
    'cowork-cafe': {
      asks: ['WiFi', 'Sockets', 'Seating', 'Food'],
      place: 'Spare Socket Coffee',
      rows: [['WiFi', 'Holds a video call'], ['Sockets', 'At every table'], ['Seating', 'Easy on weekdays'], ['Food', 'Until 4 pm']],
    },
    bouldering: {
      asks: ['Day pass', 'Shoe hire', 'First visit'],
      place: 'Tall Order Bouldering',
      rows: [['Day pass', '$22'], ['Shoe hire', '$4'], ['First visit', 'Walk in']],
    },
    padel: {
      asks: ['Price', 'Booking', 'Indoor or outdoor'],
      place: 'Glassback Padel',
      rows: [['Price', '$48 an hour'], ['Booking', 'By app'], ['Court', 'Indoor']],
    },
    tennis: {
      asks: ['Price', 'Booking', 'Covered or open'],
      place: 'Canopy Courts',
      rows: [['Price', '$14 an hour'], ['Booking', 'By app'], ['Court', 'Covered']],
    },
  };

  // The answered questions, widest appeal first. The wall takes them from the
  // top, as many as the window fits; under 700 px it takes the first nine.
  // The page sets them in capitals; write them as a sentence here.
  const ANSWERED = [
    { q: 'Sit & talk for two hours?', beat: 'sit-and-talk' },
    { q: 'After dinner, not a bar?', beat: 'sit-and-talk' },
    { q: 'Badminton tonight?', beat: 'badminton' },
    { q: 'Still open at 11?', beat: 'sit-and-talk' },
    { q: 'Somewhere that won\u2019t rush us?', beat: 'sit-and-talk' },
    { q: 'How do I book a court?', beat: 'badminton' },
    { q: 'A caf\u00e9 to work from?', beat: 'cowork-cafe' },
    { q: 'A wall to climb?', beat: 'bouldering' },
    { q: 'Padel, indoors?', beat: 'padel' },
    { q: 'Tennis, covered?', beat: 'tennis' },
  ];

  // The one question no beat covers. It is always on the wall, outlined, last.
  const UNANSWERED = { q: 'Pottery, no membership?' };

  const data = { DRAFT, APP_URL, BEATS, ANSWERED, UNANSWERED };
  if (typeof module === 'object' && module.exports) module.exports = data;
  else window.ikapData = data;
})();
