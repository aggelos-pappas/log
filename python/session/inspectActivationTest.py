import asyncio
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from session.inspectSession import Inspector


class Node:
    def __init__(self, *, editable: bool, focused: bool = False) -> None:
        self.editable = editable
        self.focused = focused


class Locator:
    def __init__(self, page, match) -> None:
        self.page = page
        self.match = match

    def nodes(self):
        return [node for node in self.page.nodes if self.match(node)]

    def and_(self, other):
        return Locator(self.page, lambda node: self.match(node) and other.match(node))

    async def count(self) -> int:
        return len(self.nodes())

    async def is_editable(self, timeout=None) -> bool:
        found = self.nodes()
        return bool(found) and all(node.editable for node in found)

    async def focus(self, timeout=None) -> None:
        self.nodes()[0].focused = True

    async def wait_for(self, state=None, timeout=None) -> None:
        if not self.nodes():
            raise RuntimeError("nothing matched")

    async def click(self, timeout=None) -> None:
        await self.page.mouse.click(self)


class Mouse:
    def __init__(self, page) -> None:
        self.page = page

    async def click(self, field) -> None:
        for reveal in self.page.reveals:
            reveal()


class Page:
    def __init__(self, nodes, reveals=()) -> None:
        self.nodes = nodes
        self.reveals = list(reveals)
        self.mouse = Mouse(self)

    def locator(self, selector: str) -> Locator:
        if selector == ":focus":
            return Locator(self, lambda node: node.focused)
        return Locator(self, lambda node: node.editable)


class ActivationTests(unittest.TestCase):
    def inspector(self, page):
        inspector = object.__new__(Inspector)
        inspector.page = page
        inspector.mouse = page.mouse
        return inspector

    def activate(self, page, field):
        return asyncio.run(self.inspector(page).activateSearchField(Locator(page, lambda node: node is field)))

    def test_an_unnamed_searchbox_the_snapshot_resolver_returns_is_activated(self):
        field = Node(editable=True)
        page = Page([field])
        active = self.activate(page, field)
        self.assertTrue(field.focused)
        self.assertEqual(asyncio.run(active.count()), 1)

    def test_a_search_opener_reveals_and_activates_the_field(self):
        opener = Node(editable=False)
        field = Node(editable=True)
        page = Page([opener, field], [lambda: setattr(field, "focused", True)])
        active = self.activate(page, opener)
        self.assertTrue(field.focused)
        self.assertEqual(asyncio.run(active.count()), 1)

    def test_activation_refuses_when_no_editable_field_takes_focus(self):
        opener = Node(editable=False)
        page = Page([opener])
        with self.assertRaises(RuntimeError):
            self.activate(page, opener)


if __name__ == "__main__":
    unittest.main()
