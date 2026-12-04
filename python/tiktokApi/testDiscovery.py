import unittest
from unittest.mock import MagicMock, patch
from tiktokApi import details


class DiscoveryModes(unittest.TestCase):
    vid = "7676887069293153566"

    def extract(self, mode, pages, **options):
        item = {"id": self.vid, "author": {"id": "5", "uniqueId": "creator", "secUid": "creatorKey"}}
        with patch.object(details.accountRoute, "session", return_value=MagicMock()), patch.object(details.browserIdentity, "resolve", return_value={"userAgent": "fixture", "os": "windows"}), patch.object(details.browserIdentity, "headers", return_value={}), patch.object(details.fetch, "_api_once", side_effect=[{"itemInfo": {"itemStruct": item}}, *pages]) as calls:
            answer = details.extractDetails({"videoId": self.vid, "mode": mode, **options}, {})
        self.assertEqual(answer["requestsUsed"], calls.call_count)
        self.assertEqual(sum(m["requests"] for m in answer["timings"].values()), calls.call_count)
        self.assertTrue(all(m["ms"] >= 0 for m in answer["timings"].values()))
        return answer

    def testModes(self):
        comments = {"comments": [{"cid": "1"}], "has_more": 0}
        self.assertNotIn("replies", self.extract("broad", [comments])["data"]["comments"][0])
        answer = self.extract("competitor", [comments, {"comments": [{"cid": "2"}], "has_more": 0}])
        self.assertEqual(answer["data"]["comments"][0]["replies"][0]["id"], "2")

    def testCompetitorLimitIncludesReplies(self):
        for size in (999, 1000):
            pages = [{"comments": [{"cid": "parent"}], "has_more": 0},
                     {"comments": [{"cid": str(i)} for i in range(size)], "has_more": 0}]
            answer = self.extract("competitor", pages)
            self.assertEqual(len(answer["data"]["comments"][0]["replies"]), 999)
            self.assertEqual(answer["ok"], size == 999)
            if size == 1000:
                self.assertEqual(answer["code"], "videoCommentLimitReached")

    def testMoreThanSixtyRequests(self):
        parents = {"comments": [{"cid": str(i)} for i in range(70)], "has_more": 0}
        answer = self.extract("competitor", [parents] + [{"comments": [], "has_more": 0}] * 70)
        self.assertTrue(answer["ok"])
        self.assertEqual(answer["requestsUsed"], 72)

    def testCommentRequestBudgetsStopAdvancingCursors(self):
        for mode, budget in (("broad", 100), ("competitor", 1100)):
            with self.subTest(mode=mode):
                pages = [{"comments": [{"cid": "same"}], "has_more": 1, "cursor": i}
                         for i in range(1, budget + 1)]
                answer = self.extract(mode, pages)
                self.assertEqual(answer["code"], "videoCommentRequestLimitReached")
                self.assertEqual(answer["requestsUsed"], budget + 1)
                self.assertEqual(len(answer["data"]["comments"]), 1)

    def testBlankCreatorPage(self):
        for body, headers in [(b"", {}), (b"  ", {"content-type": "text/plain"}), (b"", {"content-type": "application/json", "tt_orcas_res": "1"})]:
            client = MagicMock()
            client.session.get.return_value = MagicMock(status_code=200, text=body.decode(), content=body, headers=headers)
            with self.assertRaises(details.fetch.EmptyCreatorPosts):
                details.fetch._api_once(client, "/api/post/item_list/", {}, signed=False, base=False, host=details.fetch.WWW, referer=None)

    @patch.object(details.time, "sleep")
    def testBlankCreatorPageFallsBackToUnsignedList(self, sleep):
        pages = [{"itemList": [{"id": "7", "createTime": 700}], "hasMore": 1, "cursor": 42},
                 details.fetch.EmptyCreatorPosts("blank"), details.fetch.EmptyCreatorPosts("blank"),
                 {"itemList": [{"id": "5", "createTime": 500}], "hasMorePrevious": False}]
        with patch.object(details, "requestPage", wraps=details.requestPage) as requests:
            answer = self.extract("profiles", pages)
        self.assertTrue(answer["ok"])
        self.assertEqual([row["id"] for row in answer["data"]["recentVideos"]], ["7", "5"])
        self.assertEqual([call.args[1] for call in requests.call_args_list],
                         ["/api/item/detail/", "/api/post/item_list/", "/api/post/item_list/", "/api/post/item_list/", "/api/creator/item_list/"])
        self.assertIs(requests.call_args_list[-1].kwargs["base"], True)

    def testOmkarLatestPostsRequest(self):
        api = MagicMock(return_value={"itemList": [], "hasMore": 0})
        details.users.get_posts("creatorKey", None, api)
        api.assert_called_once_with("/api/post/item_list/", {
            "secUid": "creatorKey", "count": 35, "cursor": 0,
            "post_item_list_request_type": 0, "coverFormat": 2, "needPinnedItemIds": "true",
        })

    @patch.object(details.time, "sleep")
    def testCreator(self, sleep):
        page = {"itemList": [{"id": str(i), "createTime": i} for i in range(1, 8)], "hasMore": 0}
        answer = self.extract("profiles", [page])
        self.assertTrue(answer["ok"], answer)
        self.assertEqual([v["id"] for v in answer["data"]["recentVideos"]], ["7", "6", "5", "4"])
        self.assertEqual(self.extract("profiles", [], knownCreators=["creatorKey"])["requestsUsed"], 1)
        sleep.assert_called_once_with(5)
