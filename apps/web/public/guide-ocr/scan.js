// One worker per scan. The caller terminates it on completion, cancellation or timeout.
// Tesseract.js-core 7.0.0 and English/Hindi Tesseract trained data. See v1/LICENSE.txt.
/* global importScripts, TesseractCore */
importScripts("./v1/core.js");

self.onmessage = async ({ data }) => {
  try {
    const engine = await TesseractCore({ print: () => {}, printErr: () => {} });
    const languages = data.hindi ? ["eng", "hin"] : ["eng"];
    await Promise.all(
      languages.map(async (lang) => {
        const response = await fetch("./v1/" + lang + ".gz", {
          credentials: "omit",
          redirect: "error",
        });
        if (!response.ok || !response.body) throw Error();
        const stream = response.body.pipeThrough(new DecompressionStream("gzip"));
        const bytes = await new Response(stream).arrayBuffer();
        engine.FS.writeFile("/" + lang + ".traineddata", new Uint8Array(bytes));
      }),
    );
    const api = new engine.TessBaseAPI();
    if (api.Init(null, languages.join("+"), 1, undefined) !== 0) throw Error();
    api.SetVariable("tessedit_pageseg_mode", "11");
    engine.FS.writeFile("/input", new Uint8Array(data.png));
    if (api.SetImageFile(1, 0) === 1) throw Error();
    api.Recognize(null);
    const text = api.GetUTF8Text();
    api.End();
    self.postMessage(text.slice(0, 12000));
  } catch {
    self.postMessage(null);
  }
};
