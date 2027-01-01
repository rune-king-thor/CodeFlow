import * as esbuild from "esbuild";
import {copyFileSync, mkdirSync} from "fs";
mkdirSync("../assets",{recursive:true});
await esbuild.build({entryPoints:["src/main.js"],bundle:true,minify:true,outfile:"../assets/app.js",
 loader:{".woff2":"file",".woff":"file"},assetNames:"fonts/[name]-[hash]",logLevel:"info"});
copyFileSync("index.html","../assets/index.html");
