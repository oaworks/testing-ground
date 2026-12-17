import yaml from "js-yaml";

export default function (eleventyConfig) {
  // Page and environment lists are YAML (src/<product>/*.yml), read by src/_data/<product>.js.
  eleventyConfig.addDataExtension("yml,yaml", (contents) => yaml.load(contents));
  eleventyConfig.addWatchTarget("src/**/*.yml");

  // Cloudflare Pages headers file, copied as is.
  eleventyConfig.addPassthroughCopy({ "src/_headers": "_headers" });

  return {
    dir: { input: "src", output: "_site" },
    templateFormats: ["njk"],
    htmlTemplateEngine: "njk",
  };
}
