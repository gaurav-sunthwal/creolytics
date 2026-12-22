# Client messages

Clients can open Messages from the sidebar, the dashboard reply banner, a campaign or a deal notification. The speech bubble in the header opens the same inbox over the current task. Expand a conversation to see the list and the chat side by side on wide screens. On phones the back arrow returns to the list. Drafts stay in memory during navigation and are discarded on reload or sign-out.

## How a campaign manager works

1. **Start a conversation.** Find a participating creator in Discover and make an offer, or choose an active campaign and offer to several matching creators. Creators can also start by applying. No separate first-message invitation is needed.
2. **Review replies.** Search by name, handle or campaign. Use Needs review to find offers that require a response and posts ready for review. Awaiting creator shows outstanding offers. Accepted includes agreements that have reached posting or completion. Closed includes completed, declined and cancelled deals.
3. **Check context.** Select the creator’s name for their profile. Each chat keeps the campaign, price and next action visible. The timeline records who accepted and when. Review offer shows the agreement and any required credit before accepting or countering.
4. **Follow up.** Choose Select and pick up to 50 open or completed chats for one campaign. Review names and last messages before sending. Everyone receives an individual message. No recipient list appears in a creator’s conversation.
5. **Prepare email.** Email drafts uses the same selection and a shared subject and body. Only unlocked contacts with an available address have an Open draft button. Each opens separately through the configured mail app. Opening a draft does not confirm delivery.

## What scales and what still needs work

- Messages reuse the existing deal history. Two campaigns with the same creator have distinct threads. The creator portal continues to receive messages through its existing deals. This is in-app messaging, with no Instagram DM or YouTube integration.
- The list loads 30 chats per page. A thread opens its latest 50 events and can load older pages. When visible the workspace checks for activity about every seven seconds with a chat open, or fifteen seconds with just a list. The collapsed header checks unread counts every thirty seconds. This is polling, so updates may take a few seconds.
- The server checks account ownership, access, campaign, creator identity, deal state and the latest reviewed message before writing a batch in one transaction. A changed thread stops the batch. Review the updated selection before retrying. Follow-ups do not spend credits. Inbox read state is shared by the client workspace.
- Before launch, test with connected brand and creator accounts on a staging environment, measure response times with realistic histories and check mobile mail app behavior. Test that an opt-out or closed deal cannot receive further automated outreach before enabling any automation.
- A managed bulk email service still needs a verified sending domain, recipient preferences, unsubscribe and suppression handling, delivery records, bounce handling, retries and rate limits. The current build does not send email automatically.

## Research behind the design

[Shopify Inbox conversation management](https://help.shopify.com/en/manual/inbox/conversations) informed the decision to keep the person, transaction context and actions together. In Creolytics the transaction is a campaign deal, so a creator can have more than one private conversation with the same brand.

[Google’s email sender guidelines](https://support.google.com/mail/answer/81126) describe authentication and unsubscribe requirements for sending to personal Gmail accounts at scale. These are part of the email launch checklist. A creator sharing a work address does not by itself establish a marketing subscription.
