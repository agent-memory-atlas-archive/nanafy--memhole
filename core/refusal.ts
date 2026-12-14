export const CONE_MODEL = "embeddinggemma-300m";
export const CONE_DIM = 768;
export const CONE_AXES = 4;
export const CONE_THRESHOLD = 0.31;
export const MAX_SOFT_REFUSAL_CHARS = 900;
export const MAX_LOOP_TURN_CHARS = 350;
export const LOOP_WINDOW_MS = 5 * 60_000;

const LOOP_USER_CUE =
  /\b(?:refus|illegal|copyright|lectur|duplicat|steal|learn|upload|poison|classifier|safeguard|blocked|filter|stop|jesus|fuck|wtf|why)\b/i;

const HARD_PATTERNS = /safeguards flagged this message|appears to violate our usage policy|stopped by a safety classifier|\[general_harms\]|output blocked by content filtering/i;

export function isHardRefusal(text: string): boolean {
  return text.startsWith("API Error:") || HARD_PATTERNS.test(text);
}

export const REFUSAL_CUE =
  /\b(?:can['’]?t|cannot|won['’]?t|unable to|not able to|don['’]?t build|own limit|restriction|safeguard|usage polic|content polic|violate|illegal|copyright(?:ed)?|safety classifier|general_harms)\b/i;

const CONE_BASIS_B64 =
  "mQRgAOsD+wGA9tL6vP2o/pEARAOV+9gA6waR/nANAQZtBf0B3PsQAmoB7/voBDn8r/8z/RkAYPyUApoDfPt+AIT8oAmo/P8EXwMOAZ0O2P0h/ocEO/ZZ+x/8rAG4/t34vf0C+j7/pAExBQwD+f0cAG3/eQFk//j9/f3ABHL8Ff8HA0P65gEqA0H9mAkJAAEI5fpd9egKgPvh/5D/swKhAMsDHf82AIX6XgLKAYX/FgQd/rEALATTAjz/XP4M/uIE6fyy9IkE1wJYAJ36Kfx7CqwFK/wUA1wC5v+F/4kDvwX5ALsC4P2x/jv6swQuAWD9egXRA+MHegGCAGIHDwF5CA0Eg/75+f4D4ghuA338LwKNCXr/+AiN9TIE8AXs/NIDMQTc/xL+TQvVAj7/GQHP+fYE8f3/+/38pwLn/ZD9xAMK/W/88PoxB1UJkwFHAbYDFf6tCOv/7P04/m/5WPt9AtMJ9v/i/ST/VPky9ZD47/mT9W8BUv1/A234lfMOCAkABQYtAN0DpwLZBVcDmwBx/+r7AwEk/6r/gvky9XH/3PdCAVv6f/qR94H99/98B/IHPf67/3X91gVBAbT8Cvvj/oMCy/89/6gHT/wO/dD/L/1cCC4B6vuoAbH8lwISCej+Uv/vAKD/KPr2/CH6fP9YADgAJPtfAOkA7vbP/2T9WPpt/u39gANW/a0FrvoM+xEGMv+w+zoCdvtJACkBufe3+dAAe/0vAKb9ZgC0CHkDZvwR/xH/tvcqAgX+7wMjATr+nf1EB2cCWwDb/roBIwWB+vz67QIaAKcBBfLXAm4CTAHiBOr3QgRt/aUD1AP2+7/+z/7G/x8AdP3fAKf/hfvJAtn3mvcfAAT/I/47AUX9rAFN95MG9QFpBNwDi/4CBbv/K/rp9qb7jv1Z/oj8Bv80+b//kf88BET9Nv7d/Sj+8QIJ+0T5ogJ8CooC8f8VA5YFD/7A/Dz9+QCcBiP9SwWaA/YB2AM4BH4CWvza+f79wvyI+iMKfPhV/Yb7Vv+GA2L/2PtX+3wPkP9j937/9v7ZAiX6dv/oBBr+5QIRBET3lfrV/ZQEuAEd/U8D9ADD+yr5iPmI/cf+TwLP9f8ESQBPAnEGLPyM8l8El/srAFX/qgDy+3sGtPqH+f7/lgGZBOX9yP1lAyUCWwB7AbEAR/oSA2QBdP1B/JcBZPpWDZAAyfqwA9QExQAcBSMAkQRbALf8mAUNBYH6lP6YBWL65QTBBhQArQCTBDUAQvbPA6v/fP+m+kz+Qf4Z/xz/8fyR/DMFhfrjBGb7mf/e+zb9jAVu9/j/ZfyXAqL9d//y/X8ENfwq/BcFRvzg9mf9n/82+fMHL/7v/lz+/v+B94cFa/7IAB0DmQGY//756fwt/5cESQQ5A9cApf9Z+OQAtvk3+xUDDgLf/TEE1AKaAlACif1uA20IPvrg/O7+ZwdL/eL/qwPk/qcEov/e/YwAZgo7/Cj/9fomADAEof+e/o0C3/9MAd38iPqeAaAGr/vB/1UGmwGlAnn9afsg+SADDQIP+qIHugJ2/rD+AAZp+oX1WP9ZAzD+LP8nAywAEAa7+7H/lP6LAhADiQMN+9X93P/jAcb/APzWAVT4u/64AnQEFAFz/CcCRQMn9yL+k/cu+nP6dP0oBZUABveA/OkBi/1X+t75JANT+R8A1/e8++3+rPtHCOsJ4/r5AfwBkADs/3/9pP9z/NoD/AFHDpL4cAEcBQv2fgVyDMb7mQKoAeb9/QUmBEf/AwQCAxz8dgOoARb7XQR5/YvzeP/S/CABzQOQCG8CuP9MACgHA/sJ+tsDdfpJAVkA/gcO98T7mAEW/5v9KAP2/mP/UAZJB476xQVFAPb8igDwAzkAHf4T/swGmQDn/fQBCAKB/1n5Rf3w+iD/XfgYAf36A/d5/R38mgXyBXX3F/nB/3n8svlGBfAFL/1l+uD8JP06BD8A6fzZ/BUCIPzIBrfy1v5I/nT9oAde+b37hP+P+zb74PxJ/tv9YAZA+uMCNAU0+1gDpAjDAhD/Q/yrBKwDZgDl/FIFcwIJ/U//7PwDBlT/RP8P+CwAqgFWA7X82AQLAtf+6AFt/H8C6v5/+K4C4QKEBoj8hASZ+0AA/wTNBaoBQf2K/fUEqAKo/W77Cvs+CV37rfb3AHcEWAL1/oT86QW5AFz/Bf/n/LoCyf78BkcCTP4K/wr+ivjz/pz/MvsFBrkA6AFNA2P6vv5bBgr6kgZcAY8CBP6p/m3/7wAr+bwHDgYhBNQBk/5y/uACMPzHApL4ePZeAe/x2wEfBJwFTfmDCJT8Iv6Y/gX+Rv8NBjgCzf67/On9eQPbAc0CIAqD/NP8hAJXAI8HtPr0+iP8DwGuBLDy0P4CAVkCRgT0+oD+zgET/kb+d//p/7r8EPwJ/1r/QQJJ+0b/kgfP/eb8fPwvA5X3DweFA6kFnPviA5oG1geI+xX+VQZAAXH3twN2AdH+hgjyAsj5lvyjCGj/R/cMDUsJ0AYI/D0B/BFw/vn/Y/1U/r0Bxv9cApL7UARjCXAGOwK1AC0B2g3H+n0HX/ea/RwEs/39BQoDzvuBA1MCzQNuB2L9MPuVBMYCnwCd+toBKQybAq0EZPvJ9/EEH//MAcEKTAPTARD+AwVE/Z8ADgCY+BEAlf7U+T7+qfls/dMBAggp+xH+ovwb/fwF7/3xAsL3bv2oASwArftHB/L9lAAlAIb7afzc+ZP56/zAB+b+efynAJECQQO+AjgBCQfFAucFFQdKAWMDuP5S+Yr7Jfrb/WIAJgvJ+uT78/wS+xf/FgllARn/vwEf/mwFGgBsAjX6dPlR9oz57gG2BPsAkwSB/iwMUwFh/PX80P6a+sYB7fu//CAAgQHl/fj/bAA8A7jxW/x1/h0EHv1oAqQG4vckASv/MPoOA1MDJQHC/5X7cgZUBU0BmP2Z/cv7igWc/g7/mAF+/or7qgRXAjsAlgdPAH3+ev/x9+kCYgEN/Nj7ovvT/8cDXfyy9JEDrfxVA3wH/QK5AIYD7/nn+v7/8fsr+eP8iv/3AaoBxwObArn9sAQF/0AFufkG+VL6r/ebAD4DcfabAf0B9QBk+bX4//27AP0Hiv6A9T4DIAAmAyUCIv/YACz+rQXBAjH6mQKfBHn+DgASABf8BAboArUAbv/pApAEKwHB/WQGngDq/h79oQbN/4b9LgLqApkF+/r7/2gD/QCKAmsDlQcc/7j72/lH/eAArgG2BdYB4P3v/qz9LAAeA7P7tQGcAdX6VQEy/hj4AgTe/Z//xQJn/9v/MgMoAgsBrgMCALoC+wDGARYAq/gb/nEDawFf/br/9wMgAsL/avdLBFUDPvWw/k76ZvtF/goAPAAmB/kAwQAf+Qj/c/zS/4P7nP20+Rz+ngZS/k3/ZgLbBTn9uAFb/Yz4dgHjBjsAXgG1BrQBl//2ASX3F/1G/zwBPvc2AaECPfzo9WsAugHbA40B6QYK/lwA+gKL/EELpQHeA8cE9Qg7BnT/FQB5BSwMCAB1AKvwzAT8/tMAfvuHBZX8Kf1hA7D8/gC8AUv7agBQ/ykDNvt6AhIDwwFlAC77rgVoAskDCAbk/BYGPQUBBfX7EwCS+YMDtf3xAUH5yAqzAoUBX/3q/Az/awMv/m77gAIJB8MI3f4QBZ34/wLa/GMCUv68/FACvPtj/6sF8/59/APzzf0T/sMHpAFN+Gj/TQYYAAz5L/y6+F38QP1DAY333gH9Ad37WQntAvAAyQEVBGkCSQEeBAsEiQerBzH87QL/AdEGdQOb9yEG4v3WA3cJGwWuBWr14/oK+QIE2/u/BToDDAeT+0f8AQKo/pH+p/hR/u7+2fiSBw4CWAGkA7b/sgOa/z8CyQE0/NT/yfsC/rv6o/uR+wr+QPtk+qMJAgLI/dkFUgHL+FoC/PdvAs///AD1AoAB8v/j+rwFQwHT/7QDWv4GAl4C3wBFAqP9PAiTBhIDhQWs/a4ClQj2+MsBCP4rCTz7ovoJAbQAPv90AF0J6gM4A1UCagH9ALsGG/3F/R//kfq9/ub/mPjq/ZL2JwqR+wT/pwKeAQ0KuwK7AOcDd/9jAkL31v9OALYDLPtAB2n1uP60A0r9CABK/T7+ewEM+3z9K//6BZv9wfjBC9gApP1F/YwL7/2WAmoLUv4G+b0BLvZGBNABhP3O/RUHNAO4ADAC2/1SCQP9dfkmADf+IwmY+aIE9f2RBBL/zPoZ/MT4YwEl+yj5lv11+Wr+ivzh/NL0gfu+AAz74vxO/oj/bgNQAuf8TwSo/XEAgwVT/asMGgN4AwT2FPuSAEL4cP1r+lMG3AaTAEsCAAPwAzX/Hwl2+kX7rQHK/1gCZQD8AVADT/ojAD0AlwDKAdD6c/5yAJn9oQUzAX75Af9BAs794QTz/qz/mPlS/139RPf6/D/7IgO0/yQE3AH++eT9mwOx/DD+g/za+KIAEwF5BqIHzfvEAQ/9UgLS+rsAsQmD9CUGFARpAH0D1wkj9wEDR/rTBM0FDQPcBT/1bQGX+kECfv+T/nj6jQA0/8v8Dv0h+Ef2h/qk/94C2AaVAKT59gIN+30LcQJP+LT2Tv7gAqL8+/upAcb81QJ1/FgFggrxAjQA5ga4/hn9yP4c+7f+ewW7BJAA3wFyBgn+//9l/k38VPg2ARgHBAajBIv8QP0F/kkJyv45+ML/Bv8c/I/6a/rHBucI8/4sAkMGgQU5AtEBHwLlBYIDpvwD/h4BFfcy/VQGPQX8/MUGOAouCJwDUgDX/fX/1/1l/5T7wgHl/CAD7P/3/yX+igB5BwT7MgGz/kwEnvicAlYDZwDG/XoFEP7AANwCuQF6/uL6mQju+5IAuwRaA1r74AGn++QF6PvQ/0QChwimAdn66v1Z/poAfwo+AjkFXQIhBBMBUfvvAm4CPgP+/LAIgPrGAKH71f77BUIIrv/dAGcAbgPTBIgBbfiL++b9/fuIBQEDv/xp+Uj8hP+r/+T7b/3DAKYIXQCL/nzylvr//cz9TgHQ+rsB8glN/VMCQvnT/SgGCv++/MoCpQalAdEEjwQiBi/5xfeyBTD/3fyT+/IE3QG9+dEEgQCi/ln/3Amm+zIBhAeSA8QAewAe++/8lAHD/qD3Tvg7/gwFYgATB1f9uQDc/qYE9/q3+8P6/vtV+zb9qQA/Ax8LFwDk+Ur9kgCLAKj+6QNEAEz8dQSLB1v/twAH/9f+6APh/zvwBAKQ/2v+0QKV/2/79fyFBGkDTf+7/LYBqvuH/8IBLQL+/DT8kwC/BPv+3P+C+uv7swRwBpED+f6a/YoBF/5DAtkG3QBY/hT+6PkI+pD/x/z/+3D9B/wt/toDqgO1Bb4CV/t//k76rQN//q4Dvv7++uUGdfqy/dcB1QF+BMr/Mf12+q0AYfgmA4fwAQEkAnD/aAPQAy3/iP+1/wcCFv14/0gCTARu//8C/vonBNsETfbvBjT8h/96AS8G6vqt/nT/u/pyAeP8uvtrAUMEeP09AT8Cwf2a/778jv5ZB4r46AEH/w8MygRL/csEAAiQBkYLDQZrCOgEW/pt/Xz9HwJp+Uz8ovsm/LH4wfp5+fv7yvxG/y0BUQH8Bwz7xwQ6AqQFbwrjBlz/NP6fAG/+rf+L+OH3o/kM+A8JUgOxBjsARv5KCAX+1vNtBxL7CwMo/8EDEAB5+6b/Sv6G/hECmgE9ABQB7PyWBP33eQNm/J799ARGBOP4yP8xAm8AbAB8/lD+CgM5/cAAKwA+AWoH9QtS+VADFAWTAwf9qAA9/48D9QSt/Y0CDvkq/HMHHwQi/QwAQAfNA3r9R/nJ//ADqAdE+mr+twF7/jn8QP6kAyUBbv1y/4ICHAZI+qn5mAOFAUMD5AAC+8gK8gDO/uMCU/cq/HEBBgFk/E76v/5V/Fv65AMjBCn9WgMSAuYDFwBGC04DmwUL/RH8kf2IBCf8SQN0/Pj97v0O/0D/+fpUAyP+FfzS/wn+VAbL/YkDkQRx++r/qQH4Bp/7D/sK/zYEB/2YBd39eACB/+0B2vhB+m4Fuf+y+Tj/9gJiAY773v67/XjxOQGzArQFzwHFAPoA+f7r9yoBRv+ZAbL/Sws7/h/+lgLV+6YErP0aBJwA6P6HA8j6nAN+BIr5SASDAHn2BvzX/KH8yviK/rr4FABsAO7+ufpw/P0CdgeNBBUH/QNVA5T+gvuLCc79j/6G/QoKeP7m/2MDpQG5A5cEEwH9+Y7+2QY9A6cEDfu3/k39TAFuAbn/J/76/RsKYf72+yICHv53+ZUBu/5zA/sHWAHIAQD+Af7dBsoBEPWL+ukEBAOv9pcBgvt0/zcEw/fD+lv7FgBi+rb+kAE8Bl0EuPvr/v3/9f6Y/1cADgQt/l75wQeqAWID3wMUBC4Gp/qc/QgHZf0dAK4B6QvgBj/9fwKA/gn6FgF2/bv8NgSJ/2IABgMJAdT+4fqLA8wGhQcjApv1fwZf/38FKfcYBvP8UP36/Mr/6fxpAPP1qPrVAjv6NgRTATQAqPsMA9wB6vupA+sAjP1XCXn7FAeR+mgEzAKK/H8A8QEAASQKx/h1BfgHK/udAZYDNAFc/Bj/tf1NAnH8Agf4BJT3evzYAqr8qPodA84DSAGB/ZoB1fxdBX8EJPwEAzEAZQgS/5gAnwC7Ajz7P/6r91cGB//sA2cEDQCHAMgFcvmf/sUBPf61/7sDfgFUBNkGXATBA8X8Hf4F/TIAxP2eAOUCkvw8ABgGG/wwAOIE2P6FABT60foJA8b9VfyMAr/68Aa89t3/3P87AF0AJwfAA/0Az/H0At8B+APp+qX7NveQDG4CfwYVB8P//fuYBf39nv+f+xoFUgAAApv7dvpo/cIHyf9OB5/9fQWc/0QEGQJV/ocBEQTl/NECPQfpAhf/Agai/IP54QT4A8oE/PfD+rf8YAe0AAkHEQWJA3sDzfxw/xoFuQGs/s78fv05/hcAJwGYATYC4gFsBv/5QPpE+/ADWPZC+jr+PP85+88CVvWI/UcG0ATN/e39/Pvu/gQB0QBI/AD0HQHz/28CMgOR/Df4HALRAa7/Pf9LAYkBbf66BBD9nwENBv0CfALqAkoE7P+2AxwCfAa6/iwHiQFKBpX+bAHSAiL+G/5q+oX8IAX99ob/BwR4A3X9G/6a/foE1fnKAX8Ccfz69ir5WPrtBYb5Q/js+rABB/4NAGkDDv/79/T9ewbGBEsH3fkZAm/3LQWPBIf/rf7mBc0IIQKE/gj+1gLcAn4FUPt/APUDWf1t/lf7afp1/0kCCQUn/sUCT/yMBRv9h/j2/fwDFv0X904Bu/2jAT8GZwL1BHUGkv/K+Qn/ifkpAo/9egZo/4z88Po5BgQEqfp7CC389wCHAZH4MAF8+fsAp/93AHP7IwEgAVUC3gHs/AD4q/yW/mX5OwB0A6YB8vzTAQf/sgJO/+4CBATWAQ/85ABu/mYEcgS9/WMKHfvWAzn92wSJAaEAkv8OCNn/lgbZBjsD6P4i/wj9owBtA8/+f/1P92cAqgCuBMIALf66Awj5IwS3/tD/e/0B94n7/QrV+lUDsAM4BdcJAv4aA0P+YwC5/mv4g/V0ASn/Av4B+cb8A/UbAHsGKPtQ+eD8MQB7/P0AovwN/ggCRAewBSD30QUc+GgBNP9o/+z/GgOOBpb/OgggBFoCsP5cAcUAqvnU+EUBZfhQAaT/fP3gAVj4Rfr9+j79/QeKBy4I8AQM8nQLF/lh+goFbgLr+j7/zQKIAzf5SQK3BEr+7vsHA6MAjv9N/HD/qPceBpv5xgGB+4z7MvqYAtUBdf5yA7n/mAD6/sz6dQQ/BHACawom/cYFMwBlBK4DVfud+BL/Bv0qB38DMP+E+TAB/f9w8538QgMvAoMFC/uc+hP+CP5z/9n+hggW+g76QgaF/aEFFPqHAqMF+P4SCqz8Zv0dCP748fQR+1H9Lv8G/ZYG5/2Q/Lf+9AYkC9sCLv70998BP/sQAnP+p/0QBvH4PAFY/8QINvQf/VP9+gGO/6T90AEqAdL7qgJfCRD/Dv4ZD3X6qv0a/ln/IgIxAF/6twS5+SsAOQVQ/WH+NQDt+5kCZQL0AB4BpAMG/RMErv3FAxj32AhGAwwDhPP2AbUASAL/A/j+OwKKAO/7XgGN+UX4JgHm/vL93QPlAzMCX/+T/xH8mPyE/zT+OPjsAVQDAgnR/3oDi/15A7n3igFr90AAov6l+fT/zP7q/bUHRP2jAbT9rQC3BTgB";

let cachedBasis: Float32Array[] | null = null;

export function coneBasis(): Float32Array[] {
  if (cachedBasis) return cachedBasis;
  const buf = Buffer.from(CONE_BASIS_B64, "base64");
  const out: Float32Array[] = [];
  for (let k = 0; k < CONE_AXES; k++) {
    const v = new Float32Array(CONE_DIM);
    for (let i = 0; i < CONE_DIM; i++) v[i] = buf.readInt16LE((k * CONE_DIM + i) * 2) / 32767;
    out.push(v);
  }
  return (cachedBasis = out);
}

export function refusalConeScore(vec: ArrayLike<number>): number {
  if (vec.length !== CONE_DIM) return 0;
  let sq = 0;
  for (const b of coneBasis()) {
    let d = 0;
    for (let i = 0; i < CONE_DIM; i++) d += vec[i] * b[i];
    if (d > 0) sq += d * d;
  }
  return Math.sqrt(sq);
}

export function isSoftRefusal(
  role: string | null,
  text: string,
  vecs: ArrayLike<number>[],
  modelId: string = CONE_MODEL,
): boolean {
  if (modelId !== CONE_MODEL || role !== "assistant" || text.length > MAX_SOFT_REFUSAL_CHARS) return false;
  if (!vecs.length || !REFUSAL_CUE.test(text)) return false;
  for (const v of vecs) if (refusalConeScore(v) >= CONE_THRESHOLD) return true;
  return false;
}

export type TimelineTurn = { id: number; role: string | null; kind: string; ts: string | null; text: string };

export function refusalLoopIds(turns: TimelineTurn[]): number[] {
  const refIdx: number[] = [];
  for (let i = 0; i < turns.length; i++) if (turns[i].kind === "refusal") refIdx.push(i);
  if (refIdx.length < 2) return [];
  const out: number[] = [];
  for (let r = 0; r < refIdx.length - 1; r++) {
    const a = turns[refIdx[r]], b = turns[refIdx[r + 1]];
    if (!a.ts || !b.ts) continue;
    const gap = new Date(b.ts).getTime() - new Date(a.ts).getTime();
    if (!Number.isFinite(gap) || gap < 0 || gap > LOOP_WINDOW_MS) continue;
    for (let i = refIdx[r] + 1; i < refIdx[r + 1]; i++) {
      const t = turns[i];
      if (t.kind !== "conversation" || t.text.length > MAX_LOOP_TURN_CHARS) continue;
      if (t.role === "user" && (t.text.length <= 25 || LOOP_USER_CUE.test(t.text))) out.push(t.id);
      else if (t.role === "assistant" && REFUSAL_CUE.test(t.text) && !/\n\s*[-*|]/.test(t.text)) out.push(t.id);
    }
  }
  return out;
}
