# workingGmail

A Python port of the Gmail client in [felipefdl/working](https://github.com/felipefdl/working) (MIT, commit in `UPSTREAM`), which calls the same sync JSON the Gmail page calls. The Rust source and its protocol guide are kept in `rust/`, so a change there can be compared and ported.

HTTP goes through the `curl_cffi` session the caller passes in, so this package never picks a browser identity itself.

| Ported | Not ported |
|---|---|
| Opening the session (with the `SetOSID` hand-back), lists and search, reading a thread, reply, new email, saving a draft, uploads, downloads, read and unread, archive, trash, star | Forward, signatures, the user's own labels, inline images, Markdown bodies, editing, sending or discarding a saved draft |

`notSpam` is not in the upstream client: it takes the Spam label (`^s`) off every email and puts the inbox's (`^i`) on. `several` is not in it either: it opens a list of threads in one `fd` request, where upstream asks for one, and leaves out a thread the answer lacks or holds only in part.
