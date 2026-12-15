# Fiverr

Made by `log new platform fiverr`. Fiverr is a platform of its own: every command is `log fiverr <command> …`, and each one is an MCP tool named `fiverr<Command>`.

## What is here

| Part | Where |
| --- | --- |
| The accounts | The account store `socialAccounts` with platform `FIVERR` |
| The session (find the account, its gate, its engine, the answer back to the account store) | `src/fiverr/account/session`, on the shared `src/platformKit/session` |
| The commands | `src/cli/fiverr/index.ts`: `log fiverr session check` (MCP `fiverrSessionCheck`) |
| The engine | `python/fiverrApi/engine.py`, on the shared `python/platformKit/engine.py`; each account's governor is under `~/.logCli/fiverr/<account>` |
| The client | not vendored yet |

## Next

1. Vendor Fiverr's client under `vendor/<library>` and set `LIBRARY` in `python/fiverrApi/engine.py`. Its one curl_cffi session takes `impersonate=browserIdentity.curl_target("fiverr")` and `headers=browserIdentity.headers("fiverr")` from `python/identity/browserIdentity.py`, never a target or user agent of its own (`bun run check:oneIdentity`).
2. Fill in `ping` there: call Fiverr with the account's cookies and answer `loginState` from Fiverr's own answer.
3. Add each family as an action in the engine, a command in `src/cli/fiverr` and its rules in `COMMAND_RULES`, with a `…Live` flag for anything that acts on Fiverr.

## Requests Fiverr answers

One doc per request, built by `log capture docs --platform fiverr` from the Fiverr inspect runs:

- [apiUserTutorialsProgress](background/apiUserTutorialsProgress.md)
- [attachmentsPolicy](background/attachmentsPolicy.md)
- [billingInfo](background/billingInfo.md)
- [collections](background/collections.md)
- [domainExpertSourcingFeaturePrice](background/domainExpertSourcingFeaturePrice.md)
- [inboxCountersUnread](background/inboxCountersUnread.md)
- [indexTimeZone](background/indexTimeZone.md)
- [manageGigsCategoriesAttachments](background/manageGigsCategoriesAttachments.md)
- [manageGigsCategoriesWorkProcess](background/manageGigsCategoriesWorkProcess.md)
- [manageGigsCategoriesWorkflow](background/manageGigsCategoriesWorkflow.md)
- [manageGigsCategorySuggestion](background/manageGigsCategorySuggestion.md)
- [manageGigsGigAttributes](background/manageGigsGigAttributes.md)
- [manageGigsGigPricing](background/manageGigsGigPricing.md)
- [notificationItemsUnreadCount](background/notificationItemsUnreadCount.md)
- [phoneVerificationSecurityQuestionInfo](background/phoneVerificationSecurityQuestionInfo.md)
- [phoneVerificationVerifiedPhone](background/phoneVerificationVerifiedPhone.md)
- [realtimeWebsocket](background/realtimeWebsocket.md)
- [recommendationsPersonalizedContent](background/recommendationsPersonalizedContent.md)
- [recommendationsPersonalizedContentSectionRncCarousels](background/recommendationsPersonalizedContentSectionRncCarousels.md)
- [rt3](background/rt3.md)
- [searchInitialState](background/searchInitialState.md)
- [sellerDashboardPageApiSellervacationdataBelaruspayoutbannerdataProfilestrengthdataResourcesdata](background/sellerDashboardPageApiSellervacationdataBelaruspayoutbannerdataProfilestrengthdataResourcesdata.md)
- [usersManageGigs](background/usersManageGigs.md)
- [usersManageGigsCreatePendingAttachment](background/usersManageGigsCreatePendingAttachment.md)
- [usersManageGigsGigExamples](background/usersManageGigsGigExamples.md)
- [usersManageGigsLinkPendingAttachments](background/usersManageGigsLinkPendingAttachments.md)
- [usersManageGigsPhotos](background/usersManageGigsPhotos.md)
- [usersTaxForm](background/usersTaxForm.md)
- [verificationsTraderDetailsStatus](background/verificationsTraderDetailsStatus.md)

## Related

- Up: [All use cases](../../useCases/README.md)
- [Fiverr spec](../../specs/fiverr.md) · [Fiverr guide](../../guides/fiverr.md) · [Browsers](../../browsers.md)
- Across: [YouTube](../youtube/README.md) · [TikTok](../tiktok/README.md) · [Gmail](../gmail/README.md)
