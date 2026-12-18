import yaml from "js-yaml";

export default function (eleventyConfig) {
  // Page and environment lists are YAML (src/<product>/*.yml), read by src/_data/<product>.js.
  eleventyConfig.addDataExtension("yml,yaml", (contents) => yaml.load(contents));
  eleventyConfig.addWatchTarget("src/**/*.yml");

  // Cloudflare Pages headers file, copied as is.
  eleventyConfig.addPassthroughCopy({ "src/_headers": "_headers" });

  // Browsers ask every page's site for /favicon.ico. Without one, each test run logs a 404 in the console.
  eleventyConfig.addPassthroughCopy({ "src/favicon.ico": "favicon.ico" });

  return {
    dir: { input: "src", output: "_site" },
    templateFormats: ["njk"],
    htmlTemplateEngine: "njk",
  };
}
