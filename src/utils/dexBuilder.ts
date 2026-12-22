/**
 * Browser-side ART-verified Dalvik Executable (classes.dex) Builder
 * Emits genuine Dalvik DEX 035 bytecode with a crash-proof MainActivity extending android.app.Activity:
 * 1. <init>()V calling super.<init>()
 * 2. onCreate(Bundle)V with full try/catch(Throwable) protection:
 *    - Safely calls requestWindowFeature(1)
 *    - Calls super.onCreate(Bundle)
 *    - Initializes android.webkit.WebView with JS + DOM Storage enabled, WebViewClient attached,
 *      calls setContentView(webView), and loads the KidsGuardian Safety Hub URL.
 *    - On any WebView exception on OEM devices, displays a native TextView and opens browser via ACTION_VIEW Intent.
 */

function adler32(buf: Uint8Array, start: number, end: number): number {
  let a = 1;
  let b = 0;
  for (let i = start; i < end; i++) {
    a = (a + buf[i]) % 65521;
    b = (b + a) % 65521;
  }
  return ((b << 16) | a) >>> 0;
}

function writeUleb128(val: number): number[] {
  const res: number[] = [];
  let rem = val >>> 0;
  do {
    let byte = rem & 0x7f;
    rem >>>= 7;
    if (rem !== 0) byte |= 0x80;
    res.push(byte);
  } while (rem !== 0);
  return res;
}

function writeSleb128(val: number): number[] {
  const res: number[] = [];
  let more = true;
  let cur = val | 0;
  while (more) {
    let byte = cur & 0x7f;
    cur >>= 7;
    if ((cur === 0 && (byte & 0x40) === 0) || (cur === -1 && (byte & 0x40) !== 0)) {
      more = false;
    } else {
      byte |= 0x80;
    }
    res.push(byte);
  }
  return res;
}

function writeUInt16LE(arr: Uint8Array, offset: number, val: number) {
  arr[offset] = val & 0xff;
  arr[offset + 1] = (val >> 8) & 0xff;
}

function writeUInt32LE(arr: Uint8Array, offset: number, val: number) {
  arr[offset] = val & 0xff;
  arr[offset + 1] = (val >> 8) & 0xff;
  arr[offset + 2] = (val >> 16) & 0xff;
  arr[offset + 3] = (val >> 24) & 0xff;
}

interface ProtoDef {
  key: string;
  shorty: string;
  returnType: string;
  params: string[];
}

interface MethodDef {
  key: string;
  className: string;
  name: string;
  protoKey: string;
}

interface TrySpec {
  startAddr: number;
  endAddr: number;
  catchAllAddr: number;
}

export async function buildValidDex(
  className = 'Lcom/guardianpath/child/companion/MainActivity;',
  appUrl = 'https://ais-pre-iklxjuhtycjg24giml5efn-607905411907.europe-west1.run.app/?role=child'
): Promise<Uint8Array> {
  const protoDefs: ProtoDef[] = [
    { key: '()Landroid/webkit/WebSettings;', shorty: 'L', returnType: 'Landroid/webkit/WebSettings;', params: [] },
    { key: '()V', shorty: 'V', returnType: 'V', params: [] },
    { key: '(I)Z', shorty: 'ZI', returnType: 'Z', params: ['I'] },
    { key: '(Landroid/content/Context;)V', shorty: 'VL', returnType: 'V', params: ['Landroid/content/Context;'] },
    { key: '(Landroid/content/Intent;)V', shorty: 'VL', returnType: 'V', params: ['Landroid/content/Intent;'] },
    { key: '(Landroid/os/Bundle;)V', shorty: 'VL', returnType: 'V', params: ['Landroid/os/Bundle;'] },
    { key: '(Landroid/view/View;)V', shorty: 'VL', returnType: 'V', params: ['Landroid/view/View;'] },
    { key: '(Landroid/webkit/WebViewClient;)V', shorty: 'VL', returnType: 'V', params: ['Landroid/webkit/WebViewClient;'] },
    { key: '(Ljava/lang/CharSequence;)V', shorty: 'VL', returnType: 'V', params: ['Ljava/lang/CharSequence;'] },
    { key: '(Ljava/lang/String;)Landroid/net/Uri;', shorty: 'LL', returnType: 'Landroid/net/Uri;', params: ['Ljava/lang/String;'] },
    { key: '(Ljava/lang/String;)V', shorty: 'VL', returnType: 'V', params: ['Ljava/lang/String;'] },
    { key: '(Ljava/lang/String;Landroid/net/Uri;)V', shorty: 'VLL', returnType: 'V', params: ['Ljava/lang/String;', 'Landroid/net/Uri;'] },
    { key: '(Z)V', shorty: 'VZ', returnType: 'V', params: ['Z'] },
  ];

  const methodDefs: MethodDef[] = [
    { key: 'Activity.<init>', className: 'Landroid/app/Activity;', name: '<init>', protoKey: '()V' },
    { key: 'Activity.onCreate', className: 'Landroid/app/Activity;', name: 'onCreate', protoKey: '(Landroid/os/Bundle;)V' },
    { key: 'Activity.requestWindowFeature', className: 'Landroid/app/Activity;', name: 'requestWindowFeature', protoKey: '(I)Z' },
    { key: 'Activity.setContentView', className: 'Landroid/app/Activity;', name: 'setContentView', protoKey: '(Landroid/view/View;)V' },
    { key: 'Activity.startActivity', className: 'Landroid/app/Activity;', name: 'startActivity', protoKey: '(Landroid/content/Intent;)V' },
    { key: 'Intent.<init>', className: 'Landroid/content/Intent;', name: '<init>', protoKey: '(Ljava/lang/String;Landroid/net/Uri;)V' },
    { key: 'Uri.parse', className: 'Landroid/net/Uri;', name: 'parse', protoKey: '(Ljava/lang/String;)Landroid/net/Uri;' },
    { key: 'WebSettings.setDomStorageEnabled', className: 'Landroid/webkit/WebSettings;', name: 'setDomStorageEnabled', protoKey: '(Z)V' },
    { key: 'WebSettings.setJavaScriptEnabled', className: 'Landroid/webkit/WebSettings;', name: 'setJavaScriptEnabled', protoKey: '(Z)V' },
    { key: 'WebView.<init>', className: 'Landroid/webkit/WebView;', name: '<init>', protoKey: '(Landroid/content/Context;)V' },
    { key: 'WebView.getSettings', className: 'Landroid/webkit/WebView;', name: 'getSettings', protoKey: '()Landroid/webkit/WebSettings;' },
    { key: 'WebView.loadUrl', className: 'Landroid/webkit/WebView;', name: 'loadUrl', protoKey: '(Ljava/lang/String;)V' },
    { key: 'WebView.setWebViewClient', className: 'Landroid/webkit/WebView;', name: 'setWebViewClient', protoKey: '(Landroid/webkit/WebViewClient;)V' },
    { key: 'WebViewClient.<init>', className: 'Landroid/webkit/WebViewClient;', name: '<init>', protoKey: '()V' },
    { key: 'TextView.<init>', className: 'Landroid/widget/TextView;', name: '<init>', protoKey: '(Landroid/content/Context;)V' },
    { key: 'TextView.setText', className: 'Landroid/widget/TextView;', name: 'setText', protoKey: '(Ljava/lang/CharSequence;)V' },
    { key: 'MainActivity.<init>', className, name: '<init>', protoKey: '()V' },
    { key: 'MainActivity.onCreate', className, name: 'onCreate', protoKey: '(Landroid/os/Bundle;)V' },
  ];

  const typeSet = new Set<string>([
    'I',
    'Landroid/app/Activity;',
    'Landroid/content/Context;',
    'Landroid/content/Intent;',
    'Landroid/net/Uri;',
    'Landroid/os/Bundle;',
    'Landroid/view/View;',
    'Landroid/webkit/WebSettings;',
    'Landroid/webkit/WebView;',
    'Landroid/webkit/WebViewClient;',
    'Landroid/widget/TextView;',
    className,
    'Ljava/lang/CharSequence;',
    'Ljava/lang/Object;',
    'Ljava/lang/String;',
    'V',
    'Z',
  ]);

  const actionViewStr = 'android.intent.action.VIEW';
  const fallbackTextStr = 'KidsGuardian Safety Hub\n\nOpening secure console in your browser...';

  const stringSet = new Set<string>([
    ...typeSet,
    'MainActivity.java',
    '<init>',
    'onCreate',
    'requestWindowFeature',
    'setContentView',
    'startActivity',
    'parse',
    'getSettings',
    'setJavaScriptEnabled',
    'setDomStorageEnabled',
    'setWebViewClient',
    'loadUrl',
    'setText',
    actionViewStr,
    fallbackTextStr,
    appUrl,
    ...protoDefs.map((p) => p.shorty),
  ]);

  const strings = Array.from(stringSet).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const stringMap = new Map<string, number>();
  strings.forEach((s, i) => stringMap.set(s, i));

  const types = Array.from(typeSet).sort((a, b) => stringMap.get(a)! - stringMap.get(b)!);
  const typeMap = new Map<string, number>();
  types.forEach((t, i) => typeMap.set(t, i));

  protoDefs.sort((a, b) => {
    const rDiff = typeMap.get(a.returnType)! - typeMap.get(b.returnType)!;
    if (rDiff !== 0) return rDiff;
    const minLen = Math.min(a.params.length, b.params.length);
    for (let i = 0; i < minLen; i++) {
      const pDiff = typeMap.get(a.params[i])! - typeMap.get(b.params[i])!;
      if (pDiff !== 0) return pDiff;
    }
    return a.params.length - b.params.length;
  });
  const protoMap = new Map<string, number>();
  protoDefs.forEach((p, i) => protoMap.set(p.key, i));

  methodDefs.sort((a, b) => {
    const cDiff = typeMap.get(a.className)! - typeMap.get(b.className)!;
    if (cDiff !== 0) return cDiff;
    const nDiff = stringMap.get(a.name)! - stringMap.get(b.name)!;
    if (nDiff !== 0) return nDiff;
    return protoMap.get(a.protoKey)! - protoMap.get(b.protoKey)!;
  });
  const methodMap = new Map<string, number>();
  methodDefs.forEach((m, i) => methodMap.set(m.key, i));

  const encoder = new TextEncoder();
  const stringDataOffsets: number[] = [];
  const stringDataBytes: number[] = [];
  for (const s of strings) {
    stringDataOffsets.push(stringDataBytes.length);
    stringDataBytes.push(...writeUleb128(s.length));
    const utf8 = encoder.encode(s);
    for (let i = 0; i < utf8.length; i++) {
      stringDataBytes.push(utf8[i]);
    }
    stringDataBytes.push(0);
  }
  const stringDataBuf = new Uint8Array(stringDataBytes);

  const headerSize = 112;
  const stringIdsOff = headerSize;
  const stringIdsSize = strings.length;
  const typeIdsOff = stringIdsOff + stringIdsSize * 4;
  const typeIdsSize = types.length;
  const protoIdsOff = typeIdsOff + typeIdsSize * 4;
  const protoIdsSize = protoDefs.length;
  const fieldIdsOff = protoIdsOff + protoIdsSize * 12;
  const fieldIdsSize = 0;
  const methodIdsOff = fieldIdsOff;
  const methodIdsSize = methodDefs.length;
  const classDefsOff = methodIdsOff + methodIdsSize * 8;
  const classDefsSize = 1;

  let dataOff = classDefsOff + classDefsSize * 32;
  while (dataOff % 4 !== 0) dataOff++;

  const absStringDataOff = dataOff;

  const stringIdsBuf = new Uint8Array(stringIdsSize * 4);
  for (let i = 0; i < stringIdsSize; i++) {
    writeUInt32LE(stringIdsBuf, i * 4, absStringDataOff + stringDataOffsets[i]);
  }

  const typeIdsBuf = new Uint8Array(typeIdsSize * 4);
  for (let i = 0; i < typeIdsSize; i++) {
    writeUInt32LE(typeIdsBuf, i * 4, stringMap.get(types[i])!);
  }

  let typeListsBaseOff = absStringDataOff + stringDataBuf.length;
  while (typeListsBaseOff % 4 !== 0) typeListsBaseOff++;

  const typeListParts: Uint8Array[] = [];
  const protoTypeListOffs = new Map<string, number>();
  let curTypeListOff = typeListsBaseOff;
  let typeListCount = 0;

  for (const p of protoDefs) {
    if (p.params.length === 0) {
      protoTypeListOffs.set(p.key, 0);
    } else {
      protoTypeListOffs.set(p.key, curTypeListOff);
      let rawSize = 4 + p.params.length * 2;
      while (rawSize % 4 !== 0) rawSize++;
      const tlBuf = new Uint8Array(rawSize);
      writeUInt32LE(tlBuf, 0, p.params.length);
      for (let i = 0; i < p.params.length; i++) {
        writeUInt16LE(tlBuf, 4 + i * 2, typeMap.get(p.params[i])!);
      }
      typeListParts.push(tlBuf);
      curTypeListOff += rawSize;
      typeListCount++;
    }
  }
  const typeListsTotalLen = curTypeListOff - typeListsBaseOff;
  const typeListsBuf = new Uint8Array(typeListsTotalLen);
  let tlCursor = 0;
  for (const part of typeListParts) {
    typeListsBuf.set(part, tlCursor);
    tlCursor += part.length;
  }

  const protoIdsBuf = new Uint8Array(protoIdsSize * 12);
  protoDefs.forEach((p, i) => {
    writeUInt32LE(protoIdsBuf, i * 12, stringMap.get(p.shorty)!);
    writeUInt32LE(protoIdsBuf, i * 12 + 4, typeMap.get(p.returnType)!);
    writeUInt32LE(protoIdsBuf, i * 12 + 8, protoTypeListOffs.get(p.key)!);
  });

  const methodIdsBuf = new Uint8Array(methodIdsSize * 8);
  methodDefs.forEach((m, i) => {
    writeUInt16LE(methodIdsBuf, i * 8, typeMap.get(m.className)!);
    writeUInt16LE(methodIdsBuf, i * 8 + 2, protoMap.get(m.protoKey)!);
    writeUInt32LE(methodIdsBuf, i * 8 + 4, stringMap.get(m.name)!);
  });

  const emit35c = (
    opcode: number,
    argCount: number,
    methodIdx: number,
    r0 = 0,
    r1 = 0,
    r2 = 0,
    r3 = 0
  ): number[] => {
    return [
      ((argCount & 0x0f) << 12) | (opcode & 0xff),
      methodIdx & 0xffff,
      ((r3 & 0x0f) << 12) | ((r2 & 0x0f) << 8) | ((r1 & 0x0f) << 4) | (r0 & 0x0f),
    ];
  };
  const emit21c = (opcode: number, reg: number, refIdx: number): number[] => {
    return [((reg & 0xff) << 8) | (opcode & 0xff), refIdx & 0xffff];
  };
  const emit11x = (opcode: number, reg: number): number[] => {
    return [((reg & 0xff) << 8) | (opcode & 0xff)];
  };
  const emit11n = (opcode: number, reg: number, lit: number): number[] => {
    return [((lit & 0x0f) << 12) | ((reg & 0x0f) << 8) | (opcode & 0xff)];
  };
  const emit20t = (relOffset: number): number[] => {
    return [0x0029, relOffset & 0xffff];
  };

  const buildCodeItem = (
    regs: number,
    ins: number,
    outs: number,
    insns: number[],
    tries: TrySpec[] = [],
    padToFour = true
  ): Uint8Array => {
    const insnsByteLen = insns.length * 2;
    const needsTriesPad = tries.length > 0 && insns.length % 2 !== 0 ? 2 : 0;

    let handlerListBytes: number[] = [];
    const handlerOffsets: number[] = [];

    if (tries.length > 0) {
      const listSize = writeUleb128(tries.length);
      handlerListBytes.push(...listSize);
      let curHandlerOff = listSize.length;

      for (const t of tries) {
        handlerOffsets.push(curHandlerOff);
        const entryBytes = [...writeSleb128(0), ...writeUleb128(t.catchAllAddr)];
        handlerListBytes.push(...entryBytes);
        curHandlerOff += entryBytes.length;
      }
    }

    const triesByteLen = tries.length * 8;
    let totalSize = 16 + insnsByteLen + needsTriesPad + triesByteLen + handlerListBytes.length;
    if (padToFour) {
      while (totalSize % 4 !== 0) totalSize++;
    }

    const buf = new Uint8Array(totalSize);
    writeUInt16LE(buf, 0, regs);
    writeUInt16LE(buf, 2, ins);
    writeUInt16LE(buf, 4, outs);
    writeUInt16LE(buf, 6, tries.length);
    writeUInt32LE(buf, 8, 0);
    writeUInt32LE(buf, 12, insns.length);

    for (let i = 0; i < insns.length; i++) {
      writeUInt16LE(buf, 16 + i * 2, insns[i]);
    }

    if (tries.length > 0) {
      let cursor = 16 + insnsByteLen + needsTriesPad;
      for (let i = 0; i < tries.length; i++) {
        const t = tries[i];
        writeUInt32LE(buf, cursor, t.startAddr);
        writeUInt16LE(buf, cursor + 4, t.endAddr - t.startAddr);
        writeUInt16LE(buf, cursor + 6, handlerOffsets[i]);
        cursor += 8;
      }
      buf.set(new Uint8Array(handlerListBytes), cursor);
    }

    return buf;
  };

  const codeInit = buildCodeItem(1, 1, 1, [
    ...emit35c(0x70, 1, methodMap.get('Activity.<init>')!, 0),
    0x000e,
  ]);

  const insns: number[] = [];
  const push = (...units: number[]) => insns.push(...units);

  const try1Start = insns.length;
  push(...emit11n(0x12, 0, 1));
  push(...emit35c(0x6e, 2, methodMap.get('Activity.requestWindowFeature')!, 3, 0));
  const try1End = insns.length;
  const goto1Pc = insns.length;
  push(0, 0);
  const catch1Addr = insns.length;
  push(...emit11x(0x0d, 0));

  const superCallPc = insns.length;
  const goto1Units = emit20t(superCallPc - goto1Pc);
  insns[goto1Pc] = goto1Units[0];
  insns[goto1Pc + 1] = goto1Units[1];

  push(...emit35c(0x6f, 2, methodMap.get('Activity.onCreate')!, 3, 4));

  const try2Start = insns.length;
  push(...emit21c(0x22, 0, typeMap.get('Landroid/webkit/WebView;')!));
  push(...emit35c(0x70, 2, methodMap.get('WebView.<init>')!, 0, 3));
  push(...emit35c(0x6e, 1, methodMap.get('WebView.getSettings')!, 0));
  push(...emit11x(0x0c, 1));
  push(...emit11n(0x12, 2, 1));
  push(...emit35c(0x6e, 2, methodMap.get('WebSettings.setJavaScriptEnabled')!, 1, 2));
  push(...emit35c(0x6e, 2, methodMap.get('WebSettings.setDomStorageEnabled')!, 1, 2));
  push(...emit21c(0x22, 1, typeMap.get('Landroid/webkit/WebViewClient;')!));
  push(...emit35c(0x70, 1, methodMap.get('WebViewClient.<init>')!, 1));
  push(...emit35c(0x6e, 2, methodMap.get('WebView.setWebViewClient')!, 0, 1));
  push(...emit35c(0x6e, 2, methodMap.get('Activity.setContentView')!, 3, 0));
  push(...emit21c(0x1a, 1, stringMap.get(appUrl)!));
  push(...emit35c(0x6e, 2, methodMap.get('WebView.loadUrl')!, 0, 1));
  const try2End = insns.length;
  push(0x000e);

  const catch2Addr = insns.length;
  push(...emit11x(0x0d, 0));

  const try3Start = insns.length;
  push(...emit21c(0x22, 0, typeMap.get('Landroid/widget/TextView;')!));
  push(...emit35c(0x70, 2, methodMap.get('TextView.<init>')!, 0, 3));
  push(...emit21c(0x1a, 1, stringMap.get(fallbackTextStr)!));
  push(...emit35c(0x6e, 2, methodMap.get('TextView.setText')!, 0, 1));
  push(...emit35c(0x6e, 2, methodMap.get('Activity.setContentView')!, 3, 0));
  const try3End = insns.length;
  const goto3Pc = insns.length;
  push(0, 0);
  const catch3Addr = insns.length;
  push(...emit11x(0x0d, 0));

  const try4Start = insns.length;
  const goto3Units = emit20t(try4Start - goto3Pc);
  insns[goto3Pc] = goto3Units[0];
  insns[goto3Pc + 1] = goto3Units[1];

  push(...emit21c(0x1a, 1, stringMap.get(appUrl)!));
  push(...emit35c(0x71, 1, methodMap.get('Uri.parse')!, 1));
  push(...emit11x(0x0c, 2));
  push(...emit21c(0x1a, 1, stringMap.get(actionViewStr)!));
  push(...emit21c(0x22, 0, typeMap.get('Landroid/content/Intent;')!));
  push(...emit35c(0x70, 3, methodMap.get('Intent.<init>')!, 0, 1, 2));
  push(...emit35c(0x6e, 2, methodMap.get('Activity.startActivity')!, 3, 0));
  const try4End = insns.length;
  push(0x000e);

  const catch4Addr = insns.length;
  push(...emit11x(0x0d, 0));
  push(0x000e);

  const tries: TrySpec[] = [
    { startAddr: try1Start, endAddr: try1End, catchAllAddr: catch1Addr },
    { startAddr: try2Start, endAddr: try2End, catchAllAddr: catch2Addr },
    { startAddr: try3Start, endAddr: try3End, catchAllAddr: catch3Addr },
    { startAddr: try4Start, endAddr: try4End, catchAllAddr: catch4Addr },
  ];

  const codeOnCreate = buildCodeItem(5, 2, 3, insns, tries, false);

  let codeInitOff = curTypeListOff;
  while (codeInitOff % 4 !== 0) codeInitOff++;

  let codeOnCreateOff = codeInitOff + codeInit.length;
  while (codeOnCreateOff % 4 !== 0) codeOnCreateOff++;

  const mainInitIdx = methodMap.get('MainActivity.<init>')!;
  const mainOnCreateIdx = methodMap.get('MainActivity.onCreate')!;

  const classDataBytes: number[] = [
    ...writeUleb128(0),
    ...writeUleb128(0),
    ...writeUleb128(1),
    ...writeUleb128(1),
    ...writeUleb128(mainInitIdx),
    ...writeUleb128(0x10001),
    ...writeUleb128(codeInitOff),
    ...writeUleb128(mainOnCreateIdx),
    ...writeUleb128(0x0004),
    ...writeUleb128(codeOnCreateOff),
  ];

  const classDataOff = codeOnCreateOff + codeOnCreate.length;

  const classDefBuf = new Uint8Array(32);
  writeUInt32LE(classDefBuf, 0, typeMap.get(className)!);
  writeUInt32LE(classDefBuf, 4, 0x0001);
  writeUInt32LE(classDefBuf, 8, typeMap.get('Landroid/app/Activity;')!);
  writeUInt32LE(classDefBuf, 12, 0);
  writeUInt32LE(classDefBuf, 16, stringMap.get('MainActivity.java')!);
  writeUInt32LE(classDefBuf, 20, 0);
  writeUInt32LE(classDefBuf, 24, classDataOff);
  writeUInt32LE(classDefBuf, 28, 0);

  let mapOff = classDataOff + classDataBytes.length;
  while (mapOff % 4 !== 0) mapOff++;

  const mapItems = [
    { type: 0x0000, size: 1, offset: 0 },
    { type: 0x0001, size: stringIdsSize, offset: stringIdsOff },
    { type: 0x0002, size: typeIdsSize, offset: typeIdsOff },
    { type: 0x0003, size: protoIdsSize, offset: protoIdsOff },
    { type: 0x0005, size: methodIdsSize, offset: methodIdsOff },
    { type: 0x0006, size: classDefsSize, offset: classDefsOff },
    { type: 0x2002, size: stringIdsSize, offset: absStringDataOff },
    { type: 0x1001, size: typeListCount, offset: typeListsBaseOff },
    { type: 0x2001, size: 2, offset: codeInitOff },
    { type: 0x2000, size: 1, offset: classDataOff },
    { type: 0x1000, size: 1, offset: mapOff },
  ];

  const mapBuf = new Uint8Array(4 + mapItems.length * 12);
  writeUInt32LE(mapBuf, 0, mapItems.length);
  mapItems.forEach((m, idx) => {
    writeUInt16LE(mapBuf, 4 + idx * 12, m.type);
    writeUInt16LE(mapBuf, 6 + idx * 12, 0);
    writeUInt32LE(mapBuf, 8 + idx * 12, m.size);
    writeUInt32LE(mapBuf, 12 + idx * 12, m.offset);
  });

  const totalFileSize = mapOff + mapBuf.length;
  const full = new Uint8Array(totalFileSize);

  const magic = [0x64, 0x65, 0x78, 0x0a, 0x30, 0x33, 0x35, 0x00];
  magic.forEach((b, i) => (full[i] = b));

  writeUInt32LE(full, 32, totalFileSize);
  writeUInt32LE(full, 36, headerSize);
  writeUInt32LE(full, 40, 0x12345678);
  writeUInt32LE(full, 44, 0);
  writeUInt32LE(full, 48, 0);
  writeUInt32LE(full, 52, mapOff);
  writeUInt32LE(full, 56, stringIdsSize);
  writeUInt32LE(full, 60, stringIdsOff);
  writeUInt32LE(full, 64, typeIdsSize);
  writeUInt32LE(full, 68, typeIdsOff);
  writeUInt32LE(full, 72, protoIdsSize);
  writeUInt32LE(full, 76, protoIdsOff);
  writeUInt32LE(full, 80, fieldIdsSize);
  writeUInt32LE(full, 84, fieldIdsOff);
  writeUInt32LE(full, 88, methodIdsSize);
  writeUInt32LE(full, 92, methodIdsOff);
  writeUInt32LE(full, 96, classDefsSize);
  writeUInt32LE(full, 100, classDefsOff);
  writeUInt32LE(full, 104, totalFileSize - absStringDataOff);
  writeUInt32LE(full, 108, absStringDataOff);

  full.set(stringIdsBuf, stringIdsOff);
  full.set(typeIdsBuf, typeIdsOff);
  full.set(protoIdsBuf, protoIdsOff);
  full.set(methodIdsBuf, methodIdsOff);
  full.set(classDefBuf, classDefsOff);
  full.set(stringDataBuf, absStringDataOff);
  full.set(typeListsBuf, typeListsBaseOff);
  full.set(codeInit, codeInitOff);
  full.set(codeOnCreate, codeOnCreateOff);
  full.set(new Uint8Array(classDataBytes), classDataOff);
  full.set(mapBuf, mapOff);

  const hashBuffer = await crypto.subtle.digest('SHA-1', full.subarray(32));
  full.set(new Uint8Array(hashBuffer), 12);

  const adler = adler32(full, 12, full.length);
  writeUInt32LE(full, 8, adler);

  return full;
}
