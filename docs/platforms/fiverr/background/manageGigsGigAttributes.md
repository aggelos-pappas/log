# manageGigsGigAttributes

<!-- facts:start · written by `log capture docs` from the run captures and rea. Not edited by hand. -->

| | |
| --- | --- |
| Domain | background |
| Kind | endpoint |
| doc_id | — |
| Path | `/manage_gigs/gig_attributes` |
| Sends | — |
| Reads | `extended` |
| Called from | `runs/inspect/20261204T102201_/script178.js:1 as` |
| rea | `ev_8a32899dfd78a8c03e11b372a066317add1a027f190f8daa4bcfffd8d29b140b` |

Seen 9 time(s) in 1 run(s).

| Action | Our step | Times | Status | Took | After step start | Errors |
| --- | --- | --- | --- | --- | --- | --- |
| inspect | step 7: click e439 | 1 | 200 | 712 ms | 3035 ms | — |
| inspect | scroll: container +412px in 4 steps | 1 | 200 | 415 ms | 545 ms | — |
| inspect | step 37: snapshot | 1 | 200 | 414 ms | 61929 ms | — |
| inspect | step 86: click e441 | 1 | 200 | 447 ms | 2290 ms | — |
| inspect | step 111: click e269 | 1 | 200 | 433 ms | 3512 ms | — |
| inspect | step 178: click e442 | 1 | 200 | 420 ms | 1900 ms | — |
| inspect | scroll: +759px in 7 wheel steps (myuri), 156 ms | 1 | 200 | 486 ms | 4863 ms | — |
| inspect | step 245: goto /users/<name:53>/manage_gigs/make-a-launch-video-for-your-saas-product/edit | 1 | 304 | 410 ms | 2272 ms | — |
| inspect | step 247: goto /users/<name:53>/manage_gigs/make-a-launch-video-for-your-saas-product/edit | 1 | 304 | 817 ms | 1723 ms | — |

### What it sent and what came back (the newest 3 from our runs)

Read from each run's own recording (rule 73), secrets and signed link tokens taken out. Kept in `~/.logCli/rea/clientFacts.json`, so it stays after the run is pruned.

**runs/inspect/20261204T102201_**, step 7: click e439: 200, 712 ms

Sent:

```json
{
  "query": {
    "sub_cat_id": "514"
  },
  "body": null
}
```

Answered:

```json
{
  "extended": [
    {
      "_id": "<id:1>",
      "name": "<name:1>",
      "title": "Website type",
      "description": "Select the website type you support",
      "type": "single_select",
      "filter_mode": {
        "display_type": "checkbox_group",
        "solr_field_name": "meta_website_type_s",
        "id": "<id:2>"
      },
      "order": 10,
      "required": false,
      "options": [
        {
          "name": "<name:2>",
          "display_name": "<name:3>",
          "order": 10,
          "value": "e_commerce"
        },
        {
          "name": "<name:4>",
          "display_name": "<name:5>",
          "order": 20,
          "value": "business"
        },
        {
          "name": "<name:6>",
          "display_name": "<name:7>",
          "order": 30,
          "value": "landing_page"
        },
        {
          "name": "<name:8>",
          "display_name": "<name:9>",
          "order": 40,
          "value": "blog"
        },
        {
          "name": "<name:10>",
          "display_name": "<name:11>",
          "order": 50,
          "value": "education"
        },
        {
          "name": "<name:12>",
          "display_name": "<name:13>",
          "order": 60,
          "value": "portfolio"
        },
        "… 13 more"
      ],
      "max_to_select": 1
    },
    {
      "_id": "<id:3>",
      "name": "<name:14>",
      "title": "Website features",
      "description": "Select the features you support",
      "type": "multi_select",
      "filter_mode": {
        "display_type": "checkbox_group",
        "solr_field_name": "meta_website_features_ss",
        "id": "<id:4>"
      },
      "order": 20,
      "required": false,
      "options": [
        {
          "name": "<name:15>",
          "display_name": "<name:16>",
          "order": 10,
          "value": "marketing"
        },
        {
          "name": "<name:17>",
          "display_name": "<name:18>",
          "order": 20,
          "value": "payment"
        },
        {
          "name": "<name:19>",
          "display_name": "<name:20>",
          "order": 30,
          "value": "forum"
        },
        {
          "name": "<name:21>",
          "display_name": "<name:22>",
          "order": 40,
          "value": "social_media"
        },
        {
          "name": "<name:23>",
          "display_name": "<name:24>",
          "order": 50,
          "value": "customer_support"
        },
        {
          "name": "<name:25>",
          "display_name": "<name:26>",
          "order": 60,
          "value": "shipping"
        },
        "… 19 more"
      ],
      "max_to_select": 8
    },
    {
      "_id": "<id:5>",
      "name": "<name:27>",
      "title": "Industry",
      "description": "Choose the industries you support",
      "type": "multi_select",
      "filter_mode": {
        "display_type": "checkbox_group",
        "solr_field_name": "meta_industry_ss",
        "id": "<id:6>"
      },
      "order": 30,
      "required": false,
      "options": [
        {
          "name": "<name:28>",
          "display_name": "<name:29>",
          "order": 10,
          "value": "real_estate"
        },
        {
          "name": "<name:30>",
          "display_name": "<name:31>",
          "order": 20,
          "value": "healthcare"
        },
        {
          "name": "<name:32>",
          "display_name": "<name:33>",
          "order": 30,
          "value": "photography"
        },
        {
          "name": "<name:34>",
          "display_name": "<name:35>",
          "order": 40,
          "value": "law"
        },
        {
          "name": "<name:36>",
          "display_name": "<name:37>",
          "order": 50,
          "value": "restaurant"
        },
        {
          "name": "<name:38>",
          "display_name": "<name:39>",
          "order": 60,
          "value": "recruitment"
        },
        "… 8 more"
      ],
      "max_to_select": 5
    }
  ]
}
```

**runs/inspect/20261204T102201_**, scroll: container +412px in 4 steps: 200, 415 ms

Sent:

```json
{
  "query": {
    "sub_cat_id": "514",
    "nested_subcat_id": "2617"
  },
  "body": null
}
```

Answered:

```json
{
  "extended": [
    {
      "_id": "<id:7>",
      "name": "<name:1>",
      "title": "Website type",
      "description": "Select the website type you support",
      "type": "single_select",
      "filter_mode": {
        "display_type": "checkbox_group",
        "solr_field_name": "meta_website_type_s",
        "id": "<id:2>"
      },
      "order": 10,
      "required": true,
      "options": [
        {
          "name": "<name:2>",
          "display_name": "<name:3>",
          "order": 10,
          "value": "e_commerce"
        },
        {
          "name": "<name:4>",
          "display_name": "<name:5>",
          "order": 20,
          "value": "business"
        },
        {
          "name": "<name:6>",
          "display_name": "<name:7>",
          "order": 30,
          "value": "landing_page"
        },
        {
          "name": "<name:8>",
          "display_name": "<name:9>",
          "order": 40,
          "value": "blog"
        },
        {
          "name": "<name:10>",
          "display_name": "<name:11>",
          "order": 50,
          "value": "education"
        },
        {
          "name": "<name:12>",
          "display_name": "<name:13>",
          "order": 60,
          "value": "portfolio"
        },
        "… 13 more"
      ],
      "max_to_select": 1
    },
    {
      "_id": "<id:8>",
      "name": "<name:40>",
      "title": "Programming language",
      "description": "Select the language you provide services for",
      "type": "multi_select",
      "filter_mode": {
        "display_type": "checkbox_group",
        "solr_field_name": "meta_programming_language_ss",
        "id": "<id:9>"
      },
      "order": 20,
      "required": false,
      "options": [
        {
          "name": "<name:41>",
          "display_name": "<name:42>",
          "order": 10,
          "value": "asp_net"
        },
        {
          "name": "<name:43>",
          "display_name": "<name:44>",
          "order": 20,
          "value": "html_css"
        },
        {
          "name": "<name:45>",
          "display_name": "<name:46>",
          "order": 30,
          "value": "javascript"
        },
        {
          "name": "<name:47>",
          "display_name": "<name:48>",
          "order": 40,
          "value": "perl"
        },
        {
          "name": "<name:49>",
          "display_name": "<name:50>",
          "order": 50,
          "value": "php"
        },
        {
          "name": "<name:51>",
          "display_name": "<name:52>",
          "order": 60,
          "value": "python"
        },
        "… 23 more"
      ],
      "max_to_select": 5
    },
    {
      "_id": "<id:10>",
      "name": "<name:14>",
      "title": "Website features",
      "description": "Select the features you support",
      "type": "multi_select",
      "filter_mode": {
        "display_type": "checkbox_group",
        "solr_field_name": "meta_website_features_ss",
        "id": "<id:4>"
      },
      "order": 30,
      "required": true,
      "options": [
        {
          "name": "<name:15>",
          "display_name": "<name:16>",
          "order": 10,
          "value": "marketing"
        },
        {
          "name": "<name:17>",
          "display_name": "<name:18>",
          "order": 20,
          "value": "payment"
        },
        {
          "name": "<name:19>",
          "display_name": "<name:20>",
          "order": 30,
          "value": "forum"
        },
        {
          "name": "<name:21>",
          "display_name": "<name:22>",
          "order": 40,
          "value": "social_media"
        },
        {
          "name": "<name:23>",
          "display_name": "<name:24>",
          "order": 50,
          "value": "customer_support"
        },
        {
          "name": "<name:25>",
          "display_name": "<name:26>",
          "order": 60,
          "value": "shipping"
        },
        "… 27 more"
      ],
      "max_to_select": 10
    }
  ]
}
```

**runs/inspect/20261204T102201_**, step 37: snapshot: 200, 414 ms

Sent:

```json
{
  "query": {
    "sub_cat_id": "514",
    "gig_id": "518445173",
    "nested_subcat_id": "2617"
  },
  "body": null
}
```

Answered:

```json
{
  "extended": [
    {
      "_id": "<id:7>",
      "max_to_select": 1,
      "name": "<name:1>",
      "alias": "Website type",
      "description": "Select the website type you support",
      "type": "single_select",
      "filter_mode": {
        "display_type": "checkbox_group",
        "solr_field_name": "meta_website_type_s",
        "id": "<id:2>"
      },
      "order": 10,
      "required": true,
      "options": [
        {
          "name": "<name:2>",
          "alias": "E-Commerce store",
          "order": 10,
          "value": "e_commerce",
          "display_name": "<name:3>"
        },
        {
          "name": "<name:4>",
          "alias": "Business",
          "order": 20,
          "value": "business",
          "selected": true,
          "display_name": "<name:5>"
        },
        {
          "name": "<name:6>",
          "alias": "Landing page",
          "order": 30,
          "value": "landing_page",
          "display_name": "<name:7>"
        },
        {
          "name": "<name:8>",
          "alias": "Blog",
          "order": 40,
          "value": "blog",
          "display_name": "<name:9>"
        },
        {
          "name": "<name:10>",
          "alias": "Education",
          "order": 50,
          "value": "education",
          "display_name": "<name:11>"
        },
        {
          "name": "<name:12>",
          "alias": "Portfolio",
          "order": 60,
          "value": "portfolio",
          "display_name": "<name:13>"
        },
        "… 13 more"
      ],
      "has_value": true,
      "title": "Website type"
    },
    {
      "_id": "<id:8>",
      "max_to_select": 5,
      "name": "<name:40>",
      "alias": "Programming language",
      "description": "Select the language you provide services for",
      "type": "multi_select",
      "filter_mode": {
        "display_type": "checkbox_group",
        "solr_field_name": "meta_programming_language_ss",
        "id": "<id:9>"
      },
      "order": 20,
      "required": false,
      "options": [
        {
          "name": "<name:41>",
          "alias": "ASP.NET",
          "order": 10,
          "value": "asp_net",
          "display_name": "<name:42>"
        },
        {
          "name": "<name:43>",
          "alias": "HTML & CSS",
          "order": 20,
          "value": "html_css",
          "display_name": "<name:44>"
        },
        {
          "name": "<name:45>",
          "alias": "JavaScript",
          "order": 30,
          "value": "javascript",
          "display_name": "<name:46>"
        },
        {
          "name": "<name:47>",
          "alias": "Perl",
          "order": 40,
          "value": "perl",
          "display_name": "<name:48>"
        },
        {
          "name": "<name:49>",
          "alias": "PHP",
          "order": 50,
          "value": "php",
          "display_name": "<name:50>"
        },
        {
          "name": "<name:51>",
          "alias": "Python",
          "order": 60,
          "value": "python",
          "display_name": "<name:52>"
        },
        "… 23 more"
      ],
      "title": "Programming language"
    },
    {
      "_id": "<id:10>",
      "max_to_select": 10,
      "name": "<name:14>",
      "alias": "Website features",
      "description": "Select the features you support",
      "type": "multi_select",
      "filter_mode": {
        "display_type": "checkbox_group",
        "solr_field_name": "meta_website_features_ss",
        "id": "<id:4>"
      },
      "order": 30,
      "required": true,
      "options": [
        {
          "name": "<name:15>",
          "alias": "Marketing",
          "order": 10,
          "value": "marketing",
          "display_name": "<name:16>"
        },
        {
          "name": "<name:17>",
          "alias": "Payment",
          "order": 20,
          "value": "payment",
          "display_name": "<name:18>"
        },
        {
          "name": "<name:19>",
          "alias": "Forum",
          "order": 30,
          "value": "forum",
          "display_name": "<name:20>"
        },
        {
          "name": "<name:21>",
          "alias": "Social media",
          "order": 40,
          "value": "social_media",
          "display_name": "<name:22>"
        },
        {
          "name": "<name:23>",
          "alias": "Customer support",
          "order": 50,
          "value": "customer_support",
          "display_name": "<name:24>"
        },
        {
          "name": "<name:25>",
          "alias": "Shipping",
          "order": 60,
          "value": "shipping",
          "display_name": "<name:26>"
        },
        "… 27 more"
      ],
      "has_value": true,
      "title": "Website features"
    }
  ]
}
```

<!-- facts:end -->

## What it does

Reads the extra fields a gig category asks for, such as website type, each with its options and whether it is required. rea's reading of the code shows the gig editor sends the subcategory (and the gig id once the gig exists) and keeps the `extended` list.

## What our machine does with it

Nothing in log sends this yet. It fired during the recorded gig-setup inspect run each time a subcategory was chosen or the gig editor reloaded (steps 7, 37, 86, 111, 178, 245 and 247). A future gig flow would wait for it after picking the subcategory, so it knows which extra fields to fill in.

## What can go wrong

Seen as 200, and 304 on reloads when nothing had changed. 401 or 403 would mean the session is signed out or the account is blocked, 429 that Fiverr is rate limiting (the governor backs off and the run stops, rule 94), and a 5xx a fault on Fiverr's side. The gig editor reports a failure and the extra fields do not load.

## Related

- Up: [fiverr](../README.md)
