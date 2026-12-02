def get_posts(sec_uid, cursor, api):
    params = {"secUid": sec_uid, "count": 35, "cursor": cursor or 0,
              "post_item_list_request_type": 0, "coverFormat": 2, "needPinnedItemIds": "true"}
    return api("/api/post/item_list/", params)
