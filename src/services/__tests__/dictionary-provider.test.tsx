import "@testing-library/jest-dom/vitest";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import metaFaJson from "@/internalization/dictionaries/meta/fa.json";
import activityFa from "@/internalization/dictionaries/activity/fa.json";
import settingsFa from "@/internalization/dictionaries/settings/fa.json";
import shortcutsFa from "@/internalization/dictionaries/shortcuts/fa.json";
import sharedFaJson from "@/internalization/dictionaries/shared/fa.json";
import { OutOfContextError } from "@/utils/out-of-context";
import { DictionaryProvider } from "../DictionaryProvider";
import {
  useDictionary,
  type MetaDictionary,
  type SharedDictionary,
} from "../dictionary-context";

function Probe() {
  const dictionary = useDictionary();

  return (
    <div>
      <span>{dictionary.shared.type}</span>
      <span>{dictionary.meta.notFound.title}</span>
    </div>
  );
}

const metaDictionary: MetaDictionary = metaFaJson;
const sharedDictionary: SharedDictionary = sharedFaJson;

describe("DictionaryProvider", () => {
  it("injects the provided dictionaries into its children", () => {
    const { container } = render(
      <DictionaryProvider activity={activityFa} meta={metaDictionary} shared={sharedDictionary} settings={settingsFa}
  shortcuts={shortcutsFa}>
        <Probe />
      </DictionaryProvider>
    );

    expect(container).toHaveTextContent(sharedFaJson.type);
    expect(container).toHaveTextContent(metaFaJson.notFound.title);
    expect(
      screen.queryByText(metaFaJson.notFound.description)
    ).not.toBeInTheDocument();
  });

  it("throws when useDictionary is used outside of the provider", () => {
    expect(() => render(<Probe />)).toThrow(OutOfContextError);
  });
});
