import { describe, test } from "node:test";
import { strict as assert } from "node:assert";
import { answerGuidanceQuestion, answerGuidanceForCountry, GUIDANCE_TOPICS, matchGuidanceTopic } from "./knowledge";

describe("built-in guidance answers", () => {
  test("new guidance never directs an Israel user to call or text 911", () => {
    for (const question of ["how do i text 911", "hes coming and im trapped", "my friend is being abused", "i want to die", "i was raped"]) {
      const answer = answerGuidanceForCountry(question, "IL");
      assert.doesNotMatch(answer, /call 911|text 911/i);
      assert.match(answer, /Israel|selected country|country selector/);
    }
  });
  test("US guidance keeps 911 as its emergency destination", () => {
    assert.match(answerGuidanceForCountry("hes coming and im trapped", "US"), /Call 911/);
  });
  test("Israel community answers contain Israeli services instead of a mixed US list", () => {
    const answer = answerGuidanceForCountry("i need help from my own community", "IL");
    assert.match(answer, /Shalva/);
    assert.match(answer, /118/);
    assert.match(answer, /1-800-292-333/);
    assert.doesNotMatch(answer, /Sanctuary for Families|Asiyah|Amanah|1-800-799-SAFE|National Domestic Violence Hotline/);
  });
  test("Israel danger answers give police and ambulance numbers without US crisis lines", () => {
    const answer = answerGuidanceForCountry("hes coming and im trapped", "IL");
    assert.match(answer, /100/);
    assert.match(answer, /101/);
    assert.doesNotMatch(answer, /911|988|866-488-7386/);
  });
  test("Israel suicidal answers use ERAN and immediate local help", () => {
    const answer = answerGuidanceForCountry("i want to die", "IL");
    assert.match(answer, /ERAN/);
    assert.match(answer, /1201/);
    assert.match(answer, /100 or 101/);
    assert.doesNotMatch(answer, /988|741741|911|Trevor/);
  });
  test("Israel shelter answers provide real local referral options", () => {
    const answer = answerGuidanceForCountry("i need a shelter", "IL");
    assert.match(answer, /118/);
    assert.match(answer, /WIZO/);
    assert.match(answer, /No2Violence/);
    assert.doesNotMatch(answer, /Salvation Army|Rachel's Place|1-800-799-SAFE/);
  });
  test("an explicitly requested country overrides the selected Israel country", () => {
    const answer = answerGuidanceForCountry("domestic violence help in Canada", "IL");
    assert.match(answer, /ShelterSafe/);
    assert.doesNotMatch(answer, /WIZO|ERAN/);
  });
  test("ordinary app answers do not get an irrelevant country disclaimer", () => {
    const answer = answerGuidanceForCountry("how do I use quick exit", "IL");
    assert.match(answer, /ESC/);
    assert.doesNotMatch(answer, /Confirm the country|US services/);
  });
  test("safety plan question names the safety plan page and its export options", () => {
    const answer = answerGuidanceQuestion("where is my safety plan and can I download it");
    assert.match(answer, /My Safety Plan/);
    assert.match(answer, /PDF/);
    assert.doesNotMatch(answer, /AI gateway|credits/);
  });

  test("saved notes question points at the private journal and the save button", () => {
    const answer = answerGuidanceQuestion("where are my saved abuse notes and recordings");
    assert.match(answer, /private journal/i);
    assert.match(answer, /Save button/);
  });

  test("911 question mentions the written address at the top of the text", () => {
    const answer = answerGuidanceQuestion("how do i text 911");
    assert.match(answer, /Text 911/);
    assert.match(answer, /written street address|written address/);
  });

  test("immediate danger is answered with emergency lines before anything else", () => {
    const answer = answerGuidanceQuestion("hes coming and im trapped");
    assert.match(answer, /Call 911/);
    assert.match(answer, /866-488-7386/);
    assert.match(answer, /988/);
    assert.match(answer, /Quick Exit/);
  });

  test("quick exit question explains ESC and the no-back behaviour", () => {
    const answer = answerGuidanceQuestion("how do i leave this site fast");
    assert.match(answer, /ESC/);
    assert.match(answer, /back button/);
  });

  test("calculator question explains the chosen calculation as the passcode", () => {
    const answer = answerGuidanceQuestion("how does the calculator disguise unlock");
    assert.match(answer, /calculation/);
    assert.match(answer, /passcode/);
  });

  test("an unrelated question gets the fallback and never invents an answer", () => {
    const answer = answerGuidanceQuestion("what is the capital of france");
    assert.match(answer, /I did not quite understand/);
    assert.doesNotMatch(answer, /Paris/);
  });

  test("empty input gets the fallback instead of a crash", () => {
    assert.equal(answerGuidanceQuestion("   "), matchGuidanceTopic("") ? "unexpected" : answerGuidanceQuestion(""));
    assert.match(answerGuidanceQuestion(""), /Contact page|danger/);
  });

  test("every topic has keywords and a non-empty answer", () => {
    for (const topic of GUIDANCE_TOPICS) {
      assert.ok(topic.keywords.length > 0, `${topic.id} has no keywords`);
      assert.ok(topic.answer.trim().length > 20, `${topic.id} answer is too short`);
    }
  });

  test("pinned page question does not claim to move other people's posts", () => {
    const answer = answerGuidanceQuestion("how do i pin my pages to the top");
    assert.match(answer, /pin/i);
    assert.match(answer, /does not move anyone else/);
  });

  test("a bare greeting gets the hello answer", () => {
    assert.match(answerGuidanceQuestion("hi there"), /Hello, how can I help\?/);
  });

  test("a question that merely contains the word this is not treated as a greeting", () => {
    const answer = answerGuidanceQuestion("is this my notebook private");
    assert.doesNotMatch(answer, /Hello, how can I help\?/);
    assert.match(answer, /private/i);
  });

  test("specific incident questions select incident guidance, not board moderation", () => {
    assert.equal(matchGuidanceTopic("how do I make an incident report")?.id, "incident_reports");
  });

  test("specific recording questions select body cam guidance", () => {
    assert.equal(matchGuidanceTopic("how do I start recording with body cam")?.id, "body_cam");
  });

  test("location troubleshooting is not mistaken for general GPS guidance", () => {
    assert.equal(matchGuidanceTopic("my location is wrong address not found")?.id, "location_permission");
  });

  test("saving an address selects address management", () => {
    assert.equal(matchGuidanceTopic("how do I save my address")?.id, "saved_addresses");
  });

  test("unrelated questions mentioning app do not match installation", () => {
    assert.equal(matchGuidanceTopic("can the app predict tomorrow's weather"), null);
  });

  test("deleting a conversation selects chat management, not account deletion", () => {
    assert.equal(matchGuidanceTopic("how do I delete conversation history")?.id, "guidance_threads");
  });

  test("a body cam app question is not swallowed by generic install terms", () => {
    assert.equal(matchGuidanceTopic("where is the body cam in this app")?.id, "body_cam");
  });

  test("asking about signs of abuse selects the recognize step of the 3 R's", () => {
    const answer = answerGuidanceQuestion("what are the signs of abuse, is this abuse");
    assert.match(answer, /Recognize/);
    assert.match(answer, /power and control/);
  });

  test("helping a friend selects the respond step of the 3 R's", () => {
    const answer = answerGuidanceQuestion("my friend is being abused, how do i help");
    assert.match(answer, /Respond/);
    assert.match(answer, /not their fault/);
    assert.match(answer, /call 911/);
  });

  test("asking for the hotline numbers selects the refer step of the 3 R's", () => {
    const answer = answerGuidanceQuestion("what is the national domestic violence hotline number");
    assert.match(answer, /1-800-799-SAFE/);
    assert.match(answer, /88788/);
    assert.match(answer, /Love is Respect/);
    assert.match(answer, /22522/);
  });

  test("a general resource question lists the full crisis line directory", () => {
    const answer = answerGuidanceQuestion("where can i find hotlines and crisis resources");
    assert.match(answer, /866-488-7386/);
    assert.match(answer, /741741/);
    assert.match(answer, /1-800-656-HOPE/);
    assert.match(answer, /StrongHearts/);
  });

  test("distress with no app question gets a warm answer with listening lines", () => {
    const answer = answerGuidanceQuestion("i feel so alone and nobody cares about me");
    assert.match(answer, /do not have to go through it alone/);
    assert.match(answer, /988/);
    assert.match(answer, /741741/);
  });

  test("distress plus an app question gets empathy first, then the practical answer", () => {
    const answer = answerGuidanceQuestion("im so scared, how do i use quick exit");
    assert.match(answer, /Thank you for telling me/);
    assert.match(answer, /ESC/);
  });

  test("suicidal feelings get an empathetic answer with 988, not the fallback", () => {
    const answer = answerGuidanceQuestion("i want to die");
    assert.match(answer, /988/);
    assert.match(answer, /You matter/);
    assert.doesNotMatch(answer, /did not quite understand/);
  });

  test("sexual assault disclosure gets empathy and the RAINN line", () => {
    const answer = answerGuidanceQuestion("i was raped and i dont know what to do");
    assert.match(answer, /not your fault/);
    assert.match(answer, /1-800-656-HOPE/);
  });

  test("shelter questions point at the safe housing section and the hotline", () => {
    const answer = answerGuidanceQuestion("where can i go somewhere safe tonight");
    assert.match(answer, /Shelters & safe housing/);
    assert.match(answer, /1-800-799-SAFE/);
  });

  test("teen dating questions point at Love is Respect", () => {
    const answer = answerGuidanceQuestion("my boyfriend controls my phone, is that dating abuse");
    assert.match(answer, /Love is Respect/);
    assert.match(answer, /22522/);
  });

  test("lgbtq questions point at the Trevor Project", () => {
    const answer = answerGuidanceQuestion("i am trans and my family is hurting me");
    assert.match(answer, /866-488-7386/);
    assert.match(answer, /678678/);
  });

  test("money questions explain the financial resources, not just link them", () => {
    for (const q of [
      "how do i get money to leave",
      "he controls all the money",
      "is there victim compensation",
    ]) {
      const answer = answerGuidanceQuestion(q);
      assert.match(answer, /opdv\.ny\.gov/);
      assert.match(answer, /justice\.gov\/ovw/);
      assert.match(answer, /domesticshelters\.org\/articles\/financial/);
      assert.match(answer, /financial abuse/i);
      assert.doesNotMatch(answer, /did not quite understand/);
    }
  });

  test("community and faith questions name the UJA-Federation New York directory", () => {
    for (const q of [
      "is there help in the jewish community",
      "russian speaking domestic violence help",
      "i need help from my own community",
    ]) {
      const answer = answerGuidanceQuestion(q);
      assert.match(answer, /ujafedny\.org\/domestic-violence-resources/);
      assert.match(answer, /Community & faith-based support/);
      assert.doesNotMatch(answer, /did not quite understand/);
    }
  });

  test("questions about Israel name the Weinberg Foundation survivor support page", () => {
    for (const q of [
      "is there help in israel",
      "domestic violence help in israel",
    ]) {
      const answer = answerGuidanceQuestion(q);
      assert.match(answer, /hjweinbergfoundation\.org\/enews\/supporting-survivors/);
      assert.doesNotMatch(answer, /did not quite understand/);
    }
  });

  test("mental health and counseling questions name the UJA-Federation New York programs", () => {
    for (const q of [
      "is there help in the jewish community",
      "i need a therapist",
      "i need a counselor",
    ]) {
      const answer = answerGuidanceQuestion(q);
      assert.match(answer, /ujafedny\.org\/what-we-do\/mental-health-well-being/);
      assert.doesNotMatch(answer, /did not quite understand/);
    }
  });
  test("country names select their local support topic rather than a generic resource answer", () => {
    for (const [country, id] of [
      ["Canada", "ca"], ["Mexico", "mx"], ["United Kingdom", "gb"],
      ["Ireland", "ie"], ["Germany", "de"], ["France", "fr"], ["Spain", "es"],
      ["Italy", "it"], ["Netherlands", "nl"], ["Sweden", "se"], ["Norway", "no"],
      ["Denmark", "dk"], ["Finland", "fi"],
    ]) {
      assert.equal(matchGuidanceTopic(`domestic violence help in ${country}`)?.id, `country_support_${id}`);
    }
  });

  test("UK-specific financial questions do not select US financial programs", () => {
    assert.equal(matchGuidanceTopic("financial help in United Kingdom")?.id, "country_support_gb");
  });

  test("economic abuse organization names select financial guidance", () => {
    for (const name of ["FreeFrom", "NNEDV", "Surviving Economic Abuse", "Against Economic Abuse"]) {
      assert.equal(matchGuidanceTopic(name)?.id, "financial_help");
    }
  });

  test("international directories have a local guide answer", () => {
    assert.equal(matchGuidanceTopic("NO MORE directory")?.id, "international_directories");
    assert.equal(matchGuidanceTopic("WAVE network")?.id, "international_directories");
  });

});

test("hardship words like poor and broke get financial help, not the fallback", () => {
  for (const q of ["im poor", "i am broke", "i cant pay rent"]) {
    const answer = answerGuidanceQuestion(q);
    assert.match(answer, /financial help/i);
    assert.doesNotMatch(answer, /did not quite understand/);
  }
});
