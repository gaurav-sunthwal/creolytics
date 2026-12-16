import assert from "node:assert/strict";
import { test } from "node:test";
import { outreachMessage, trackedLink } from "./outreach.ts";

test("a Play Store link carries the creator inside referrer", () => {
  const url = new URL(trackedLink("https://play.google.com/store/apps/details?id=in.demo.app", "@riddhi.drapes")!);
  assert.equal(url.searchParams.get("id"), "in.demo.app");
  assert.equal(new URLSearchParams(url.searchParams.get("referrer")!).get("utm_content"), "riddhi.drapes");
});

test("a website link keeps its own parameters", () => {
  const url = new URL(trackedLink("shop.example/sale?x=1", "riddhi", "youtube")!);
  assert.deepEqual([url.searchParams.get("x"), url.searchParams.get("utm_source"), url.searchParams.get("utm_content")], ["1", "youtube", "riddhi"]);
  assert.equal(trackedLink("", "a"), null);
  assert.equal(trackedLink("my app", "a"), null);
});

test("the message asks for the label, the rights and the price", () => {
  const text = outreachMessage({ name: "Riddhi Malvankar", company: "Tara & Thread", product: { name: "a saree app", link: "shop.example", offer: "" }, category: "Fashion", link: "https://shop.example/?utm_content=r" });
  for (const part of ["Hi Riddhi", "Tara & Thread", "a saree app", "Paid partnership", "our own ads", "price", "utm_content=r"]) assert.ok(text.includes(part), part);
});

test("a message to a manager talks about the creator", () => {
  const text = outreachMessage({ name: "Ashish C", company: "Us", product: { name: "an app", link: "", offer: "" }, category: "Comedy", link: null, manager: "Kunal" });
  assert.ok(text.startsWith("Hi, I'm from Us, and I'd like to work with Ashish C.") && text.includes("Would Ashish make one reel showing how they use it?") && !/\byour (comedy|followers)/.test(text));
});
