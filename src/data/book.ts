import type { Book, Palette, PaletteId, PresetArtId, Typeface, TypefaceId } from '../types';
import { atlasArt, botanicaArt, harborArt, lanternArt, orchardArt, solsticeArt } from '../lib/artworks';
import owlUrl from '../assets/owl.webp';

export const STORAGE_KEY = 'bookstory.book.v1';

export const PALETTES: Record<PaletteId, Palette> = {
  vermilion: {
    id: 'vermilion',
    name: 'Vermilion',
    accent: '#c3281d',
    deep: '#965b46',
    bg: '#ffffff',
    ink: '#1c1a18',
    muted: '#786b60',
    rule: '#e7dfd4',
    tint: '#f6ece5',
  },
  evergreen: {
    id: 'evergreen',
    name: 'Evergreen',
    accent: '#1f5c48',
    deep: '#527162',
    bg: '#fbfcf9',
    ink: '#17211d',
    muted: '#66766d',
    rule: '#dfe7df',
    tint: '#e9f0ea',
  },
  cobalt: {
    id: 'cobalt',
    name: 'Cobalt',
    accent: '#23509a',
    deep: '#5b6d8f',
    bg: '#fbfcfe',
    ink: '#161c28',
    muted: '#647086',
    rule: '#dde5f0',
    tint: '#e9eff8',
  },
  mulberry: {
    id: 'mulberry',
    name: 'Mulberry',
    accent: '#7d2d59',
    deep: '#8e5d77',
    bg: '#fdfbfc',
    ink: '#231820',
    muted: '#7d6875',
    rule: '#eee0e8',
    tint: '#f6ebf1',
  },
  ochre: {
    id: 'ochre',
    name: 'Saffron',
    accent: '#b16b17',
    deep: '#8a693f',
    bg: '#fffdf8',
    ink: '#221b12',
    muted: '#7e6f5c',
    rule: '#eee3d0',
    tint: '#f9f0e1',
  },
  ink: {
    id: 'ink',
    name: 'Ink',
    accent: '#b8860b',
    deep: '#4a4a4a',
    bg: '#fbfbf9',
    ink: '#141414',
    muted: '#6b6b66',
    rule: '#e3e3de',
    tint: '#f1f0ea',
  },
  dusk: {
    id: 'dusk',
    name: 'Dusk',
    accent: '#b5476b',
    deep: '#5b4a7a',
    bg: '#fcfafd',
    ink: '#221a2e',
    muted: '#756a82',
    rule: '#e8e0ee',
    tint: '#f3edf6',
  },
};

export const PALETTE_ORDER: PaletteId[] = ['vermilion', 'evergreen', 'cobalt', 'mulberry', 'ochre', 'ink', 'dusk'];

export const TYPEFACES: Record<TypefaceId, Typeface> = {
  modern: {
    id: 'modern',
    name: 'Modern',
    hint: 'Archivo',
    family: '"Archivo Variable", "Helvetica Neue", Arial, sans-serif',
    weight: 600,
    letterSpacing: -0.035,
    lineHeight: 0.95,
    maxSize: 95,
    canvasFont: '600 100px "Archivo Variable"',
    blurbWeight: 420,
    blurbLetterSpacing: -0.008,
  },
  classic: {
    id: 'classic',
    name: 'Classic',
    hint: 'DM Serif',
    family: '"DM Serif Display", Georgia, "Times New Roman", serif',
    weight: 400,
    letterSpacing: -0.018,
    lineHeight: 0.98,
    maxSize: 86,
    canvasFont: '400 100px "DM Serif Display"',
    blurbWeight: 400,
    blurbLetterSpacing: -0.004,
  },
  soft: {
    id: 'soft',
    name: 'Soft',
    hint: 'Fraunces',
    family: '"Fraunces Variable", Georgia, "Times New Roman", serif',
    weight: 600,
    letterSpacing: -0.028,
    lineHeight: 0.98,
    maxSize: 86,
    canvasFont: '600 100px "Fraunces Variable"',
    blurbWeight: 480,
    blurbLetterSpacing: -0.006,
  },
  literary: {
    id: 'literary',
    name: 'Literary',
    hint: 'Newsreader',
    family: '"Newsreader Variable", Georgia, "Times New Roman", serif',
    weight: 500,
    letterSpacing: -0.02,
    lineHeight: 0.98,
    maxSize: 88,
    canvasFont: '500 100px "Newsreader Variable"',
    blurbWeight: 400,
    blurbLetterSpacing: 0,
  },
};

export const TYPEFACE_ORDER: TypefaceId[] = ['modern', 'classic', 'soft', 'literary'];

export interface ArtPreset {
  id: PresetArtId;
  name: string;
  swatchBg: string;
  image: (palette: Palette) => string;
}

export const ART_PRESETS: ArtPreset[] = [
  { id: 'owl', name: 'Night owl', swatchBg: '#ffffff', image: () => owlUrl },
  { id: 'solstice', name: 'Solstice', swatchBg: '#fbf5ee', image: solsticeArt },
  { id: 'botanica', name: 'Botanica', swatchBg: '#f7f5ef', image: botanicaArt },
  { id: 'atlas', name: 'Atlas', swatchBg: '#f4f5f4', image: atlasArt },
  { id: 'harbor', name: 'Harbor', swatchBg: '#f3f6f8', image: harborArt },
  { id: 'lantern', name: 'Lantern', swatchBg: '#fbf6ee', image: lanternArt },
  { id: 'orchard', name: 'Orchard', swatchBg: '#f8f6ef', image: orchardArt },
];

export const OWL_URL = owlUrl;

export function resolveArtwork(book: Pick<Book, 'artwork' | 'palette'>): string {
  const artwork = book.artwork;
  if (artwork.kind === 'custom') return artwork.dataUrl;
  const preset = ART_PRESETS.find((item) => item.id === artwork.id) ?? ART_PRESETS[0];
  return preset.image(PALETTES[book.palette]);
}

export const SAMPLE_MARKDOWN = `# **CÔ BÉ QUÀNG KHĂN ĐỎ**

*Thiên phóng sự của một con sói — Chuyện rừng xanh dưới ánh sáng văn minh*

Tôi vốn là một con sói.

Nói thế để độc giả khỏi phải mất công suy đoán. Trong cái xã hội mà người ta thường đánh giá một sinh vật qua bộ lông, cái mõm và số răng nanh, thì tôi chẳng có gì để chối cãi. Tôi có lông xám, răng nhọn, mắt vàng và một cái bụng thường xuyên biểu tình vì đói.

Nhưng xin độc giả chớ vội kết luận rằng cứ có răng nanh thì nhất định phải ăn thịt người. Nếu cái lý luận ấy đúng, thì những ông chủ lò mổ hẳn phải được phong làm chúa tể của địa ngục.

Tôi sống trong rừng.

Một khu rừng nghèo, nơi cây cối mọc tự nhiên, thú vật kiếm ăn tự túc, và chưa có bất kỳ tổ chức từ thiện nào đứng ra phát gạo cứu đói cho những con sói thất nghiệp như tôi.

Sáng hôm ấy, tôi đang đi tìm thức ăn thì gặp một cô bé.

Cô bé đội chiếc mũ đỏ, khoác chiếc khăn đỏ, xách một giỏ bánh và điệu bộ hồn nhiên đến mức khiến tôi phải nghi ngờ về trình độ giáo dục gia đình em.

Tôi tiến lại gần, nở một nụ cười thân thiện nhất mà bộ mặt sói có thể cho phép.

– Chào cháu!

Cô bé nhìn tôi, chẳng những không sợ hãi mà còn đáp:

– Cháu chào bác sói!

Thật là một nền giáo dục đáng kinh ngạc! Một đứa trẻ được dạy phải lễ phép với cả những kẻ có khả năng ăn thịt mình.

Tôi hỏi:

– Cháu đi đâu mà ăn mặc đỏ rực thế kia?

– Cháu mang bánh và rượu đến thăm bà ngoại. Bà cháu ốm ạ.

Tôi gật gù. Một câu chuyện cảm động. Trong cái xã hội mà người già bị bỏ mặc, trẻ con phải tự đi xuyên rừng để chăm sóc người thân, thì tình cảm gia đình quả là thứ tài sản hiếm hoi còn sót lại.

Tôi hỏi tiếp:

– Bà cháu ở đâu?

– Ở căn nhà cuối rừng, sau cây sồi lớn ạ.

Tôi đứng lặng.

Độc giả thử nghĩ xem: Một đứa trẻ gặp một con thú dữ giữa rừng, tự khai địa chỉ nhà bà, kể rõ mục đích chuyến đi, lại còn cho biết tình trạng sức khỏe của người trong nhà.

Nếu đây không phải là sự ngây thơ thì tôi cũng không biết gọi nó là gì.

Tôi bỗng nảy ra một ý định.

Không phải vì tôi độc ác. Mà bởi cái bụng đói đôi khi có những lập luận rất thuyết phục.

Tôi nói:

– Cháu ạ, đường đến nhà bà còn xa. Hay cháu hái ít hoa tặng bà. Người già thường thích những thứ đẹp đẽ.

Cô bé reo lên, rồi chạy vào bụi hoa.

Tôi lập tức phóng đi.

Căn nhà của bà ngoại nằm giữa rừng, bé nhỏ, cũ kỹ và có một cánh cửa đóng hờ.

Tôi gõ cửa.

– Ai đấy?

– Cháu đây, bà ơi! – tôi đáp bằng một giọng cố làm cho giống trẻ con.

Bà lão mở cửa.

Vừa trông thấy tôi, bà tái mặt.

Tôi cũng tái mặt.

Bởi tôi nhận ra bà già này không hề giống những gì tôi tưởng tượng. Bà có vẻ khỏe mạnh, nhanh nhẹn, và đặc biệt là một cái nhìn đầy nghi hoặc.

– Mày là ai?

Tôi chưa kịp trả lời thì bà đã hét lên.

Thật bất công! Một con sói chưa kịp trình bày hoàn cảnh kinh tế đã bị kết án bằng ngoại hình.

Trong lúc hoảng loạn, tôi lao vào nhà, bà lão chạy trốn. Cuối cùng, tôi giành được quyền kiểm soát căn nhà.

Tôi quyết định nằm lên giường chờ cô bé.

Đó là một quyết định sai lầm mà sau này tôi phải trả giá rất đắt.

Một lúc sau, cô bé đến.

– Bà ơi!

Tôi kéo chăn lên tận cổ, cố gắng tạo ra một vẻ ngoài hiền hậu.

Cô bé bước vào, đặt giỏ bánh xuống bàn rồi tiến lại gần giường.

Em nhìn tôi một hồi.

– Bà ơi, sao tai bà to thế?

Tôi đáp:

– Để nghe cháu rõ hơn.

– Sao mắt bà to thế?

– Để nhìn cháu rõ hơn.

– Sao tay bà to thế?

– Để ôm cháu chặt hơn.

Cô bé im lặng vài giây.

Rồi em hỏi câu cuối cùng:

– Bà ơi, sao mồm bà to thế?

Tôi không trả lời ngay.

Tôi nghĩ đến thân phận mình, đến những định kiến xã hội, đến cái bụng đói từ sáng đến giờ, và đến sự bất công của một thế giới luôn bắt những kẻ yếu thế phải giải thích cho sự tồn tại của mình.

Rồi tôi nói:

– Để ăn thịt cháu!

Tôi vừa dứt lời thì cô bé hét lên.

Tôi lao tới.

Nhưng chưa kịp chạm vào chiếc khăn đỏ thì một tiếng động khủng khiếp vang lên từ ngoài cửa.

Một người thợ săn!

Ông ta xông vào, tay cầm súng, mắt sáng rực như thể vừa tìm thấy cơ hội thăng tiến trong sự nghiệp bảo vệ trật tự rừng xanh.

Tôi chưa kịp giải thích rằng mọi chuyện có phần phức tạp hơn những gì ông ta nhìn thấy thì một tiếng nổ vang lên.

Tôi ngã xuống.

Khi tỉnh dậy, tôi nằm trong bụng mình... không, xin lỗi, tôi nằm trên sàn nhà, bên cạnh là cô bé và bà ngoại.

Tôi không chết.

Nhưng người thợ săn đã khâu cho tôi một bài học nhớ đời bằng những lời đe dọa và một cuộc kiểm tra thân thể vô cùng nhục nhã.

Cô bé được ôm chầm lấy bà.

Bà ngoại khóc.

Người thợ săn được ca ngợi.

Còn tôi, kẻ duy nhất trong câu chuyện không được hỏi ý kiến, bị gọi là quái vật.

Vài ngày sau, câu chuyện lan khắp khu rừng.

Người ta kể rằng một con sói gian ác đã định ăn thịt cô bé quàng khăn đỏ và bà ngoại, nhưng cuối cùng bị người thợ săn trừng trị.

Các loài thú kéo nhau đến nghe kể. Những con cáo gật gù. Những con thỏ run rẩy. Những con nai lên án.

Tôi nằm trong hang, nghe tiếng thiên hạ bình phẩm về mình qua những lời truyền miệng.

Tôi không trách họ.

Bởi trong một xã hội mà ai cũng cần một kẻ ác để chứng minh mình là người tốt, thì một con sói như tôi quả là nhân vật vô cùng thuận tiện.

Tôi chỉ có một điều muốn nói với độc giả:

**Tôi không phủ nhận mình là sói. Tôi chỉ phản đối việc người ta cho rằng mọi con sói đều phải sống theo đúng vai diễn mà thiên hạ đã viết sẵn cho chúng.**

Còn cô bé quàng khăn đỏ?

Nghe nói sau hôm ấy, em được nhà trường tuyên dương vì tinh thần dũng cảm, bà ngoại được hội phụ nữ thăm hỏi, người thợ săn được thưởng một tấm bằng khen.

Riêng tôi, ngoài việc mất danh dự, mất tự do và mất cơ hội được trình bày, còn bị mang tiếng là một con sói háu ăn.

Thế mới biết, ở đời, có những kẻ chỉ cần mặc áo đỏ là được gọi là ngây thơ, có những kẻ chỉ cần cầm súng là được gọi là anh hùng, còn có những kẻ, dù chưa kịp mở miệng, đã bị gọi là súc sinh.

**Tôi là con sói. Và tôi đã thua. Không phải vì tôi thiếu răng nanh, mà vì tôi đã sinh ra trong một câu chuyện mà người khác có quyền viết kết cục.**

*Hết.*
`;

export const SAMPLE_BOOK: Book = {
  title: 'Cinderella',
  blurb: 'Story of a wolf',
  author: 'Hoàng Sói',
  publisher: 'NT-Story',
  markdown: SAMPLE_MARKDOWN,
  palette: 'vermilion',
  typeface: 'modern',
  artwork: { kind: 'preset', id: 'atlas' },
};

export const BLANK_BOOK: Book = {
  title: 'Untitled Story',
  blurb: 'A story waiting to be told',
  author: 'Your Name',
  publisher: 'Independent',
  markdown: `# Chapter one

Start writing your story here. You can use **bold**, *italic*, lists, quotes, tables, code blocks — anything Markdown supports.

> Every book begins with a single sentence.
`,
  palette: 'cobalt',
  typeface: 'modern',
  artwork: { kind: 'preset', id: 'atlas' },
};

export function isBook(value: unknown): value is Book {
  if (!value || typeof value !== 'object') return false;
  const b = value as Record<string, unknown>;
  return (
    typeof b.title === 'string' &&
    typeof b.blurb === 'string' &&
    typeof b.author === 'string' &&
    typeof b.publisher === 'string' &&
    typeof b.markdown === 'string' &&
    typeof b.palette === 'string' &&
    b.palette in PALETTES &&
    typeof b.typeface === 'string' &&
    b.typeface in TYPEFACES &&
    !!b.artwork &&
    typeof b.artwork === 'object' &&
    ((b.artwork as { kind?: string }).kind === 'preset' || (b.artwork as { kind?: string }).kind === 'custom')
  );
}

export const bookStorageKey = (userId: string) => `${STORAGE_KEY}.${userId}`;

/** Loads the account's draft. The first account to sign in on this browser inherits the draft saved before login was required. */
export function loadStoredBook(userId: string): Book {
  const key = bookStorageKey(userId);
  try {
    let raw = localStorage.getItem(key);
    if (!raw) {
      raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        localStorage.setItem(key, raw);
        localStorage.removeItem(STORAGE_KEY);
      }
    }
    if (!raw) return SAMPLE_BOOK;
    const parsed: unknown = JSON.parse(raw);
    if (isBook(parsed)) {
      const book: Book = { ...parsed, agendaComments: comments(parsed.agendaComments), passageComments: comments(parsed.passageComments) };
      // Guard against a missing or unknown preset id from an older draft.
      if (book.artwork.kind === 'preset' && !ART_PRESETS.some((a) => a.id === (book.artwork as { id: string }).id)) {
        return { ...book, artwork: { kind: 'preset', id: 'owl' } };
      }
      return book;
    }
  } catch {
    // Ignore malformed drafts and fall back to the sample.
  }
  return SAMPLE_BOOK;
}

function comments<T extends { id: string; text: string }>(value: unknown): T[] {
  if (!Array.isArray(value)) return [];
  return value.filter((c) => c && typeof c.id === 'string' && typeof c.text === 'string') as T[];
}

export function slugifyFilename(title: string): string {
  const slug = title
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${slug || 'bookstory-book'}.pdf`;
}
