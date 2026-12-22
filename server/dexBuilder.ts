import crypto from 'crypto';

function adler32(buf: Buffer, start: number, end: number): number {
  let a = 1;
  let b = 0;
  for (let i = start; i < end; i++) {
    a = (a + buf[i]) % 65521;
    b = (b + a) % 65521;
  }
  return ((b << 16) | a) >>> 0;
}

function writeUleb128(val: number): Buffer {
  const res: number[] = [];
  let rem = val >>> 0;
  do {
    let byte = rem & 0x7f;
    rem >>>= 7;
    if (rem !== 0) byte |= 0x80;
    res.push(byte);
  } while (rem !== 0);
  return Buffer.from(res);
}

function writeSleb128(val: number): Buffer {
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
  return Buffer.from(res);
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

/**
 * Builds a complete, ART-verified Dalvik Executable (classes.dex)
 * Containing a crash-proof MainActivity extending android.app.Activity:
 * 1. <init>()V calling super.<init>()
 * 2. onCreate(Bundle)V:
 *    - Safely calls requestWindowFeature(1) inside try/catch(Throwable)
 *    - Calls super.onCreate(Bundle)
 *    - Inside try/catch(Throwable): initializes android.webkit.WebView, enables JavaScript & DOM Storage,
 *      attaches WebViewClient, calls setContentView(webView), and loads the Safety Hub URL.
 *    - On any WebView exception (e.g. missing/updating System WebView provider on OEM devices):
 *      renders a safe native android.widget.TextView and opens the app URL in browser via Intent.ACTION_VIEW.
 */
export function buildValidDex(
  className = 'Lcom/guardianpath/child/companion/MainActivity;',
  appUrl = 'https://ais-pre-iklxjuhtycjg24giml5efn-607905411907.europe-west1.run.app/?role=child'
): Buffer {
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

  // 1. Sort strings strictly by UTF-16 code unit order
  const strings = Array.from(stringSet).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const stringMap = new Map<string, number>();
  strings.forEach((s, i) => stringMap.set(s, i));

  // 2. Sort types by string_idx
  const types = Array.from(typeSet).sort((a, b) => stringMap.get(a)! - stringMap.get(b)!);
  const typeMap = new Map<string, number>();
  types.forEach((t, i) => typeMap.set(t, i));

  // 3. Sort protos by (return_type_idx, parameter type_idxs element-by-element)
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

  // 4. Sort methods by (class_idx, name_idx, proto_idx)
  methodDefs.sort((a, b) => {
    const cDiff = typeMap.get(a.className)! - typeMap.get(b.className)!;
    if (cDiff !== 0) return cDiff;
    const nDiff = stringMap.get(a.name)! - stringMap.get(b.name)!;
    if (nDiff !== 0) return nDiff;
    return protoMap.get(a.protoKey)! - protoMap.get(b.protoKey)!;
  });
  const methodMap = new Map<string, number>();
  methodDefs.forEach((m, i) => methodMap.set(m.key, i));

  // 5. Encode string data
  const stringDataOffsets: number[] = [];
  const stringDataChunks: Buffer[] = [];
  let curStrOff = 0;
  for (const s of strings) {
    stringDataOffsets.push(curStrOff);
    const utf16LenUleb = writeUleb128(s.length);
    const strBytes = Buffer.from(s, 'utf8');
    const chunk = Buffer.concat([utf16LenUleb, strBytes, Buffer.from([0])]);
    stringDataChunks.push(chunk);
    curStrOff += chunk.length;
  }
  const stringDataBuf = Buffer.concat(stringDataChunks);

  // Header & IDs table offsets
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

  const stringIdsBuf = Buffer.alloc(stringIdsSize * 4);
  for (let i = 0; i < stringIdsSize; i++) {
    stringIdsBuf.writeUInt32LE(absStringDataOff + stringDataOffsets[i], i * 4);
  }

  const typeIdsBuf = Buffer.alloc(typeIdsSize * 4);
  for (let i = 0; i < typeIdsSize; i++) {
    typeIdsBuf.writeUInt32LE(stringMap.get(types[i])!, i * 4);
  }

  // Build type_lists for protos with parameters
  let typeListsBaseOff = absStringDataOff + stringDataBuf.length;
  while (typeListsBaseOff % 4 !== 0) typeListsBaseOff++;

  const typeListChunks: Buffer[] = [];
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
      const tlBuf = Buffer.alloc(rawSize);
      tlBuf.writeUInt32LE(p.params.length, 0);
      for (let i = 0; i < p.params.length; i++) {
        tlBuf.writeUInt16LE(typeMap.get(p.params[i])!, 4 + i * 2);
      }
      typeListChunks.push(tlBuf);
      curTypeListOff += rawSize;
      typeListCount++;
    }
  }
  const typeListsBuf = Buffer.concat(typeListChunks);

  // Build proto_ids
  const protoIdsBuf = Buffer.alloc(protoIdsSize * 12);
  protoDefs.forEach((p, i) => {
    protoIdsBuf.writeUInt32LE(stringMap.get(p.shorty)!, i * 12);
    protoIdsBuf.writeUInt32LE(typeMap.get(p.returnType)!, i * 12 + 4);
    protoIdsBuf.writeUInt32LE(protoTypeListOffs.get(p.key)!, i * 12 + 8);
  });

  // Build method_ids
  const methodIdsBuf = Buffer.alloc(methodIdsSize * 8);
  methodDefs.forEach((m, i) => {
    methodIdsBuf.writeUInt16LE(typeMap.get(m.className)!, i * 8);
    methodIdsBuf.writeUInt16LE(protoMap.get(m.protoKey)!, i * 8 + 2);
    methodIdsBuf.writeUInt32LE(stringMap.get(m.name)!, i * 8 + 4);
  });

  // Dalvik bytecode instruction emitters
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
  ): Buffer => {
    const insnsByteLen = insns.length * 2;
    const needsTriesPad = tries.length > 0 && insns.length % 2 !== 0 ? 2 : 0;

    let handlerListBuf = Buffer.alloc(0);
    const handlerOffsets: number[] = [];

    if (tries.length > 0) {
      const listSizeBuf = writeUleb128(tries.length);
      const chunks: Buffer[] = [listSizeBuf];
      let curHandlerOff = listSizeBuf.length;

      for (const t of tries) {
        handlerOffsets.push(curHandlerOff);
        // sleb128(0) = catch-all only, followed by uleb128(catchAllAddr)
        const entryBuf = Buffer.concat([writeSleb128(0), writeUleb128(t.catchAllAddr)]);
        chunks.push(entryBuf);
        curHandlerOff += entryBuf.length;
      }
      handlerListBuf = Buffer.concat(chunks);
    }

    const triesByteLen = tries.length * 8;
    let totalSize = 16 + insnsByteLen + needsTriesPad + triesByteLen + handlerListBuf.length;
    if (padToFour) {
      while (totalSize % 4 !== 0) totalSize++;
    }

    const buf = Buffer.alloc(totalSize);
    buf.writeUInt16LE(regs, 0);
    buf.writeUInt16LE(ins, 2);
    buf.writeUInt16LE(outs, 4);
    buf.writeUInt16LE(tries.length, 6);
    buf.writeUInt32LE(0, 8); // debug_info_off
    buf.writeUInt32LE(insns.length, 12);

    for (let i = 0; i < insns.length; i++) {
      buf.writeUInt16LE(insns[i], 16 + i * 2);
    }

    if (tries.length > 0) {
      let cursor = 16 + insnsByteLen + needsTriesPad;
      for (let i = 0; i < tries.length; i++) {
        const t = tries[i];
        buf.writeUInt32LE(t.startAddr, cursor);
        buf.writeUInt16LE(t.endAddr - t.startAddr, cursor + 4);
        buf.writeUInt16LE(handlerOffsets[i], cursor + 6);
        cursor += 8;
      }
      handlerListBuf.copy(buf, cursor);
    }

    return buf;
  };

  // CodeItem 0: MainActivity.<init>()V
  const codeInit = buildCodeItem(1, 1, 1, [
    ...emit35c(0x70, 1, methodMap.get('Activity.<init>')!, 0), // invoke-direct {v0}, Activity.<init>()V
    0x000e, // return-void
  ]);

  // CodeItem 1: MainActivity.onCreate(Bundle)V
  // v0, v1, v2 = locals; v3 = p0 (this); v4 = p1 (Bundle)
  const insns: number[] = [];
  const push = (...units: number[]) => insns.push(...units);

  // --- Try 1: requestWindowFeature(1) ---
  const try1Start = insns.length;
  push(...emit11n(0x12, 0, 1)); // const/4 v0, 1 (Window.FEATURE_NO_TITLE)
  push(...emit35c(0x6e, 2, methodMap.get('Activity.requestWindowFeature')!, 3, 0)); // this.requestWindowFeature(1)
  const try1End = insns.length;
  const goto1Pc = insns.length;
  push(0, 0); // placeholder for goto/16 superCallPc
  const catch1Addr = insns.length;
  push(...emit11x(0x0d, 0)); // move-exception v0

  const superCallPc = insns.length;
  const goto1Units = emit20t(superCallPc - goto1Pc);
  insns[goto1Pc] = goto1Units[0];
  insns[goto1Pc + 1] = goto1Units[1];

  // Call super.onCreate(savedInstanceState)
  push(...emit35c(0x6f, 2, methodMap.get('Activity.onCreate')!, 3, 4)); // invoke-super {v3, v4}, Activity.onCreate(Bundle)V

  // --- Try 2: Fullscreen WebView ---
  const try2Start = insns.length;
  push(...emit21c(0x22, 0, typeMap.get('Landroid/webkit/WebView;')!)); // new-instance v0, WebView
  push(...emit35c(0x70, 2, methodMap.get('WebView.<init>')!, 0, 3)); // invoke-direct {v0, v3}, WebView.<init>(Context)V
  push(...emit35c(0x6e, 1, methodMap.get('WebView.getSettings')!, 0)); // invoke-virtual {v0}, WebView.getSettings()
  push(...emit11x(0x0c, 1)); // move-result-object v1
  push(...emit11n(0x12, 2, 1)); // const/4 v2, 1
  push(...emit35c(0x6e, 2, methodMap.get('WebSettings.setJavaScriptEnabled')!, 1, 2));
  push(...emit35c(0x6e, 2, methodMap.get('WebSettings.setDomStorageEnabled')!, 1, 2));
  push(...emit21c(0x22, 1, typeMap.get('Landroid/webkit/WebViewClient;')!));
  push(...emit35c(0x70, 1, methodMap.get('WebViewClient.<init>')!, 1));
  push(...emit35c(0x6e, 2, methodMap.get('WebView.setWebViewClient')!, 0, 1));
  push(...emit35c(0x6e, 2, methodMap.get('Activity.setContentView')!, 3, 0));
  push(...emit21c(0x1a, 1, stringMap.get(appUrl)!));
  push(...emit35c(0x6e, 2, methodMap.get('WebView.loadUrl')!, 0, 1));
  const try2End = insns.length;
  push(0x000e); // return-void

  const catch2Addr = insns.length;
  push(...emit11x(0x0d, 0)); // move-exception v0

  // --- Try 3: Fallback native TextView ---
  const try3Start = insns.length;
  push(...emit21c(0x22, 0, typeMap.get('Landroid/widget/TextView;')!));
  push(...emit35c(0x70, 2, methodMap.get('TextView.<init>')!, 0, 3));
  push(...emit21c(0x1a, 1, stringMap.get(fallbackTextStr)!));
  push(...emit35c(0x6e, 2, methodMap.get('TextView.setText')!, 0, 1));
  push(...emit35c(0x6e, 2, methodMap.get('Activity.setContentView')!, 3, 0));
  const try3End = insns.length;
  const goto3Pc = insns.length;
  push(0, 0); // placeholder for goto/16 try4Start
  const catch3Addr = insns.length;
  push(...emit11x(0x0d, 0)); // move-exception v0

  // --- Try 4: Fallback browser Intent.ACTION_VIEW ---
  const try4Start = insns.length;
  const goto3Units = emit20t(try4Start - goto3Pc);
  insns[goto3Pc] = goto3Units[0];
  insns[goto3Pc + 1] = goto3Units[1];

  push(...emit21c(0x1a, 1, stringMap.get(appUrl)!));
  push(...emit35c(0x71, 1, methodMap.get('Uri.parse')!, 1));
  push(...emit11x(0x0c, 2)); // move-result-object v2 (Uri)
  push(...emit21c(0x1a, 1, stringMap.get(actionViewStr)!));
  push(...emit21c(0x22, 0, typeMap.get('Landroid/content/Intent;')!));
  push(...emit35c(0x70, 3, methodMap.get('Intent.<init>')!, 0, 1, 2));
  push(...emit35c(0x6e, 2, methodMap.get('Activity.startActivity')!, 3, 0));
  const try4End = insns.length;
  push(0x000e); // return-void

  const catch4Addr = insns.length;
  push(...emit11x(0x0d, 0)); // move-exception v0
  push(0x000e); // return-void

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

  const classDataBuf = Buffer.concat([
    writeUleb128(0), // static_fields_size
    writeUleb128(0), // instance_fields_size
    writeUleb128(1), // direct_methods_size
    writeUleb128(1), // virtual_methods_size
    writeUleb128(mainInitIdx),
    writeUleb128(0x10001), // ACC_PUBLIC | ACC_CONSTRUCTOR
    writeUleb128(codeInitOff),
    writeUleb128(mainOnCreateIdx),
    writeUleb128(0x0004), // ACC_PROTECTED
    writeUleb128(codeOnCreateOff),
  ]);

  const classDataOff = codeOnCreateOff + codeOnCreate.length;

  const classDefBuf = Buffer.alloc(32);
  classDefBuf.writeUInt32LE(typeMap.get(className)!, 0);
  classDefBuf.writeUInt32LE(0x0001, 4); // ACC_PUBLIC
  classDefBuf.writeUInt32LE(typeMap.get('Landroid/app/Activity;')!, 8);
  classDefBuf.writeUInt32LE(0, 12); // interfaces_off
  classDefBuf.writeUInt32LE(stringMap.get('MainActivity.java')!, 16);
  classDefBuf.writeUInt32LE(0, 20); // annotations_off
  classDefBuf.writeUInt32LE(classDataOff, 24);
  classDefBuf.writeUInt32LE(0, 28); // static_values_off

  let mapOff = classDataOff + classDataBuf.length;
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

  const mapBuf = Buffer.alloc(4 + mapItems.length * 12);
  mapBuf.writeUInt32LE(mapItems.length, 0);
  for (let i = 0; i < mapItems.length; i++) {
    mapBuf.writeUInt16LE(mapItems[i].type, 4 + i * 12);
    mapBuf.writeUInt16LE(0, 4 + i * 12 + 2);
    mapBuf.writeUInt32LE(mapItems[i].size, 4 + i * 12 + 4);
    mapBuf.writeUInt32LE(mapItems[i].offset, 4 + i * 12 + 8);
  }

  const totalFileSize = mapOff + mapBuf.length;
  const dexBuf = Buffer.alloc(totalFileSize);

  Buffer.from('dex\n035\0', 'ascii').copy(dexBuf, 0);
  dexBuf.writeUInt32LE(totalFileSize, 32);
  dexBuf.writeUInt32LE(headerSize, 36);
  dexBuf.writeUInt32LE(0x12345678, 40);
  dexBuf.writeUInt32LE(0, 44);
  dexBuf.writeUInt32LE(0, 48);
  dexBuf.writeUInt32LE(mapOff, 52);
  dexBuf.writeUInt32LE(stringIdsSize, 56);
  dexBuf.writeUInt32LE(stringIdsOff, 60);
  dexBuf.writeUInt32LE(typeIdsSize, 64);
  dexBuf.writeUInt32LE(typeIdsOff, 68);
  dexBuf.writeUInt32LE(protoIdsSize, 72);
  dexBuf.writeUInt32LE(protoIdsOff, 76);
  dexBuf.writeUInt32LE(fieldIdsSize, 80);
  dexBuf.writeUInt32LE(fieldIdsOff, 84);
  dexBuf.writeUInt32LE(methodIdsSize, 88);
  dexBuf.writeUInt32LE(methodIdsOff, 92);
  dexBuf.writeUInt32LE(classDefsSize, 96);
  dexBuf.writeUInt32LE(classDefsOff, 100);
  dexBuf.writeUInt32LE(totalFileSize - absStringDataOff, 104);
  dexBuf.writeUInt32LE(absStringDataOff, 108);

  stringIdsBuf.copy(dexBuf, stringIdsOff);
  typeIdsBuf.copy(dexBuf, typeIdsOff);
  protoIdsBuf.copy(dexBuf, protoIdsOff);
  methodIdsBuf.copy(dexBuf, methodIdsOff);
  classDefBuf.copy(dexBuf, classDefsOff);
  stringDataBuf.copy(dexBuf, absStringDataOff);
  typeListsBuf.copy(dexBuf, typeListsBaseOff);
  codeInit.copy(dexBuf, codeInitOff);
  codeOnCreate.copy(dexBuf, codeOnCreateOff);
  classDataBuf.copy(dexBuf, classDataOff);
  mapBuf.copy(dexBuf, mapOff);

  const sha1 = crypto.createHash('sha1').update(dexBuf.subarray(32)).digest();
  sha1.copy(dexBuf, 12);

  const checksum = adler32(dexBuf, 12, totalFileSize);
  dexBuf.writeUInt32LE(checksum, 8);

  return dexBuf;
}
