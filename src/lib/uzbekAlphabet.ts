/**
 * Yangi ōzbek lotin alifbosi (Ḡ ḡ, Ō ō, Ş ş, Ç ç) transliteratsiya moduli.
 *
 * Alifbo jadvali:
 *  - G' g' (Gʻ gʻ, G’ g’, G‘ g‘, G` g`) -> Ḡ ḡ
 *  - O' o' (Oʻ oʻ, O’ o’, O‘ o‘, O` o`) -> Ō ō
 *  - Sh sh / SH                         -> Ş ş / Ş
 *  - Ch ch / CH                         -> Ç ç / Ç
 *  - ng                                 -> ng (ōzgarişsiz)
 *  - ’ (tutuq belgisi)                  -> ’ (ōzgarişsiz)
 */

const APOSTROPHE_CLASS = `['\u02BB\u02BC\u2018\u2019\`]`;

// Inglizça va texnik sōzlar — ularda "sh"/"ch" harf birikmalari ōzgartirilmaydi
const PROTECTED_WORDS = new Set([
  'dashboard', 'refresh', 'cash', 'cache', 'cached', 'caching',
  'search', 'searching', 'searched', 'check', 'checked', 'checking',
  'checkbox', 'checklist', 'checkpoint', 'choose', 'choice', 'choices',
  'branch', 'branches', 'switch', 'switches', 'switched', 'switching',
  'launch', 'launched', 'launching', 'flash', 'rich', 'watch', 'watching',
  'tech', 'technical', 'technology', 'technologies', 'techno',
  'python', 'chrome', 'chromium', 'github', 'gitlab', 'bitbucket',
  'touch', 'touchstart', 'touchend', 'touchmove', 'match', 'matched',
  'matches', 'matching', 'fetch', 'fetched', 'fetching', 'patch', 'patched',
  'batch', 'hash', 'hashes', 'hashed', 'hashing', 'mesh', 'auth', 'oauth',
  'path', 'paths', 'show', 'shown', 'shows', 'showing', 'shell', 'bash',
  'powershell', 'ssh', 'shadcn', 'shadow', 'shadows', 'short', 'shorts',
  'shortcut', 'shortcuts', 'shrink', 'share', 'shared', 'sharing', 'shares',
  'schema', 'schemas', 'scheme', 'schemes', 'archive', 'archived', 'archives',
  'architecture', 'merchant', 'channel', 'channels', 'chart', 'charts',
  'chunk', 'chunks', 'char', 'chars', 'character', 'characters',
  'change', 'changed', 'changes', 'changing', 'charge', 'charged', 'charges',
  'chatbot', 'chatgpt', 'child', 'children', 'chip', 'chips', 'crash',
  'crashed', 'crashes', 'crashing', 'csharp', 'apache', 'sheet', 'sheets',
  'shield', 'shift', 'shop', 'shopify', 'shopping', 'shipping', 'ship',
  'push', 'pushed', 'pushing', 'publish', 'published', 'publisher',
  'finish', 'finished', 'finishing', 'english', 'french', 'german',
  'spanish', 'polish', 'turkish', 'russian', 'trash', 'dash', 'slash',
  'backslash', 'underscore', 'screenshot', 'screenshots', 'webhook',
  'webhooks', 'websocket', 'websockets', 'localhost', 'machine', 'reach',
  'research', 'schedule', 'scheduled', 'scheduler', 'schedules', 'school',
  'science', 'scratch', 'scroll', 'scrolling', 'sketch', 'smooth',
  'snapshot', 'snapshots', 'speech', 'stretch', 'threshold', 'voucher',
  'wish', 'wishlist', 'workbench', 'workshop', 'yahoo', 'fish', 'dish',
  'wash', 'brush', 'crush', 'fresh', 'flash', 'crash', 'flashback',
  'attach', 'attached', 'attachment', 'dispatch', 'dispatcher', 'scratch',
  'mismatch', 'stopwatch', 'showcase', 'spreadsheet', 'stylesheet',
  'dashboard', 'flash', 'cache', 'catch', 'caught', 'checkout', 'championship',
  'chain', 'blockchain', 'machine', 'exchange', 'benchmark', 'orchestrate',
  'merchandise', 'purchase', 'recharge', 'approach', 'couch', 'coach',
  'anchor', 'synchronization', 'synchronize', 'synchronized', 'async',
  'asynchronous', 'synchronous', 'echo', 'techstack', 'webhook', 'richlink',
  'checkbox', 'dropdown', 'shadowdom', 'shimmer', 'shorthand', 'showroom',
  'showcase', 'shutdown', 'shuttle', 'flashcard', 'dashboard', 'searchbar',
  'chat', 'chats', 'chatgpt',
]);

// Inglizça sōzga ōzbekça qōşimça qōşilganda (masalan: Dashboardga, GitHubdan, Refreshni)
const PROTECTED_PREFIXES = [
  'dashboard', 'github', 'gitlab', 'bitbucket', 'chatgpt', 'chatbot',
  'websocket', 'webhook', 'localhost', 'powershell', 'screenshot',
  'shopify', 'python', 'chrome', 'chromium', 'refresh', 'search',
  'checkbox', 'checklist', 'checkpoint', 'architecture', 'archive',
  'merchant', 'channel', 'schema', 'shadow', 'shortcut', 'snapshot',
  'publish', 'webhook', 'oauth', 'shadcn', 'schedule', 'apache',
  'csharp', 'english', 'russian', 'turkish', 'spanish', 'german',
  'french', 'polish', 'sheet', 'shield', 'switch', 'branch', 'launch',
  'cache', 'check', 'chart', 'chunk', 'change', 'charge', 'crash',
  'trash', 'slash', 'push', 'fetch', 'patch', 'batch', 'match', 'hash',
  'shell', 'bash', 'show', 'share', 'short', 'shrink', 'shop', 'ship',
  'attach', 'dispatch', 'benchmark', 'blockchain', 'exchange', 'purchase',
  'echo',
];

const OG_ENDING_WORDS = new Set([
  'bog', 'tog', 'sog', 'dog', 'chog', 'yig', 'og', 'bug', 'dug',
  'mog', 'shug', 'yog', 'qog', 'chug', 'jag', 'lag', 'mag',
]);

// URL, email, @username, #tag, backtick kod va fayl nomlarini himoyalovçi regex
const PROTECTED_SPAN_RE =
  /(`[^`\n]*`|https?:\/\/[^\s<>"')]+|t\.me\/[^\s<>"')]+|www\.[^\s<>"')]+|[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}|@[A-Za-z0-9_]{2,}|\/(?:api|sites|assets|public|src)\/[^\s<>"')]*|\b[A-Za-z0-9_-]+\.(?:zip|html?|css|js|jsx|ts|tsx|py|go|rs|rb|php|json|svg|png|jpe?g|webp|ico|env|md|txt|sql|db|xml|yaml|yml|toml|lock|log|pdf)\b)/gi;

function convertWord(word: string): string {
  // Identifikatorlarni (underscore, camelCase, ichida raqam aralash texnik tokenlar) himoyalash
  if (word.includes('_')) return word;
  if (/[a-z][A-Z]/.test(word)) return word;
  if (/[A-Za-z]\d|\d[A-Za-z]/.test(word)) return word;

  const lower = word.toLowerCase();
  const cleanLower = lower.replace(new RegExp(APOSTROPHE_CLASS, 'g'), '');

  // Tōliq himoyalangan inglizça sōz
  if (PROTECTED_WORDS.has(lower) || PROTECTED_WORDS.has(cleanLower)) {
    return word;
  }

  // Inglizça prefiks + ōzbekça qōşimça (masalan: Dashboardga, GitHubdan, Checkni)
  for (const prefix of PROTECTED_PREFIXES) {
    if (lower.startsWith(prefix)) {
      const rest = word.slice(prefix.length);
      if (!rest) return word;
      if (/^['\u02BB\u02BC\u2018\u2019`]/.test(rest)) {
        return word.slice(0, prefix.length) + rest[0] + convertWord(rest.slice(1));
      }
      return word.slice(0, prefix.length) + convertUzbekLetters(rest);
    }
  }

  return convertUzbekLetters(word);
}

function convertUzbekLetters(segment: string): string {
  let out = segment;

  // 1. O' / o' -> Ō / ō (harf bilan davom etganda)
  out = out.replace(
    new RegExp(`([Oo])${APOSTROPHE_CLASS}(?=[A-Za-z\u00C0-\u024F\u1E20\u1E21])`, 'g'),
    (_, ch: string) => (ch === 'O' ? '\u014C' : '\u014D')
  );

  // 2. G' / g' -> Ḡ / ḡ (harf bilan davom etganda)
  out = out.replace(
    new RegExp(`([Gg])${APOSTROPHE_CLASS}(?=[A-Za-z\u00C0-\u024F\u1E20\u1E21])`, 'g'),
    (_, ch: string) => (ch === 'G' ? '\u1E20' : '\u1E21')
  );

  // 3. Sōz oxiridagi G' / g' (masalan: bog', tog', sog', yig', cho'g')
  out = out.replace(
    new RegExp(`^([A-Za-z\u014C\u014D\u1E20\u1E21]*[Gg])${APOSTROPHE_CLASS}$`, 'g'),
    (full: string, stem: string) => {
      const normalized = stem
        .toLowerCase()
        .replace(/\u014D/g, 'o')
        .replace(/\u1E21/g, 'g');
      if (OG_ENDING_WORDS.has(normalized)) {
        const last = stem[stem.length - 1];
        return stem.slice(0, -1) + (last === 'G' ? '\u1E20' : '\u1E21');
      }
      return full;
    }
  );

  // 4. Sh / SH / sh -> Ş / ş
  out = out.replace(/SH/g, '\u015E');
  out = out.replace(/Sh/g, '\u015E');
  out = out.replace(/sH/g, '\u015F');
  out = out.replace(/sh/g, '\u015F');

  // 5. Ch / CH / ch -> Ç / ç
  out = out.replace(/CH/g, '\u00C7');
  out = out.replace(/Ch/g, '\u00C7');
  out = out.replace(/cH/g, '\u00E7');
  out = out.replace(/ch/g, '\u00E7');

  return out;
}

function transliteratePlainSegment(segment: string): string {
  // Bitta sōzga yopişgan apostrofli qismlarni (o'chirish, qo'shish, ma'lumot) saqlab ajratamiz
  return segment.replace(
    new RegExp(`[A-Za-z\u00C0-\u024F\u1E20\u1E21]+(?:${APOSTROPHE_CLASS}[A-Za-z\u00C0-\u024F\u1E20\u1E21]*)*`, 'g'),
    (match: string, offset: number, whole: string) => {
      // Agar sōz oldida ochuvçi apostrof bōlsa va oxirida yopuvçi apostrof bōlsa (masalan: 'logo'), oxirgi apostrofni tegmaymiz
      const prevChar = offset > 0 ? whole[offset - 1] : '';
      if (
        prevChar &&
        /['\u02BB\u02BC\u2018\u2019`]/.test(prevChar) &&
        /['\u02BB\u02BC\u2018\u2019`]$/.test(match)
      ) {
        const inner = match.slice(0, -1);
        const tail = match.slice(-1);
        return convertWord(inner) + tail;
      }
      return convertWord(match);
    }
  );
}

/**
 * Oddiy matnni yangi ōzbek lotin alifbosiga (Ḡ ḡ, Ō ō, Ş ş, Ç ç) ōtkazadi.
 * URL, email, @username, fayl nomlari va inglizça texnik atamalarni saqlab qoladi.
 */
export function toNewUzbekAlphabet(text: string): string {
  if (!text || typeof text !== 'string') return text;
  if (!/(sh|ch|[og]['\u02BB\u02BC\u2018\u2019`])/i.test(text)) return text;

  const parts = text.split(PROTECTED_SPAN_RE);
  for (let i = 0; i < parts.length; i++) {
    // Juft indekslar - oddiy matn, toq indekslar - himoyalangan spanlar (URL/email/@handle/kod)
    if (i % 2 === 0 && parts[i]) {
      parts[i] = transliteratePlainSegment(parts[i]);
    }
  }
  return parts.join('');
}

const SKIP_TAGS = new Set([
  'SCRIPT',
  'STYLE',
  'CODE',
  'PRE',
  'TEXTAREA',
  'NOSCRIPT',
  'SVG',
  'PATH',
  'INPUT',
  'SELECT',
  'OPTION',
]);

const TRANSLIT_ATTRS = ['placeholder', 'title', 'aria-label'] as const;

function shouldSkipElement(el: Element | null): boolean {
  let curr: Element | null = el;
  while (curr) {
    if (SKIP_TAGS.has(curr.tagName)) return true;
    if (curr.hasAttribute('data-no-uz-translit')) return true;
    const ce = curr.getAttribute('contenteditable');
    if (ce === 'true' || ce === '') return true;
    curr = curr.parentElement;
  }
  return false;
}

function transliterateTextNode(node: Text): void {
  const val = node.nodeValue;
  if (!val || !val.trim()) return;
  if (shouldSkipElement(node.parentElement)) return;
  const next = toNewUzbekAlphabet(val);
  if (next !== val) {
    node.nodeValue = next;
  }
}

function transliterateElementAttrs(el: Element): void {
  if (SKIP_TAGS.has(el.tagName) && el.tagName !== 'INPUT' && el.tagName !== 'TEXTAREA') {
    return;
  }
  if (el.hasAttribute('data-no-uz-translit')) return;

  for (const attr of TRANSLIT_ATTRS) {
    const val = el.getAttribute(attr);
    if (!val) continue;
    const next = toNewUzbekAlphabet(val);
    if (next !== val) {
      el.setAttribute(attr, next);
    }
  }
}

function transliterateSubtree(root: Node): void {
  if (root.nodeType === Node.TEXT_NODE) {
    transliterateTextNode(root as Text);
    return;
  }
  if (root.nodeType !== Node.ELEMENT_NODE && root.nodeType !== Node.DOCUMENT_NODE) {
    return;
  }

  if (root.nodeType === Node.ELEMENT_NODE) {
    const el = root as Element;
    if (el.hasAttribute('data-no-uz-translit')) return;
    transliterateElementAttrs(el);
    if (SKIP_TAGS.has(el.tagName)) return;
  }

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  let current = walker.nextNode();
  while (current) {
    if (current.nodeType === Node.TEXT_NODE) {
      transliterateTextNode(current as Text);
    } else if (current.nodeType === Node.ELEMENT_NODE) {
      transliterateElementAttrs(current as Element);
    }
    current = walker.nextNode();
  }
}

let observerInstalled = false;

/**
 * Butun sayt bōyiça (React sahifalari, modallar, toast bildirişnomalar, dinamik API matnlari)
 * yangi ōzbek lotin alifbosini real vaqtda qōllovçi kuzatuvçini ișga tuşiradi.
 */
export function installUzbekAlphabetObserver(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined' || observerInstalled) {
    return;
  }
  observerInstalled = true;

  if (document.title) {
    const nextTitle = toNewUzbekAlphabet(document.title);
    if (nextTitle !== document.title) {
      document.title = nextTitle;
    }
  }

  const root = document.documentElement;
  transliterateSubtree(root);

  const observer = new MutationObserver((mutations) => {
    for (const m of mutations) {
      if (m.type === 'characterData') {
        transliterateTextNode(m.target as Text);
      } else if (m.type === 'attributes' && m.target.nodeType === Node.ELEMENT_NODE) {
        transliterateElementAttrs(m.target as Element);
      } else if (m.type === 'childList') {
        m.addedNodes.forEach((node) => transliterateSubtree(node));
      }
    }

    if (document.title) {
      const nextTitle = toNewUzbekAlphabet(document.title);
      if (nextTitle !== document.title) {
        document.title = nextTitle;
      }
    }
  });

  observer.observe(root, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ['placeholder', 'title', 'aria-label'],
  });
}
