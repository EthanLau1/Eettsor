"""Small single-process SQLite reference. Trusted caller, one workspace."""

import sqlite3
from uuid import uuid4


class Built:
    def __init__(self, pins):
        self.pins = pins
        self.db = sqlite3.connect(":memory:")
        self.db.row_factory = sqlite3.Row
        self.db.executescript("""
  CREATE TABLE agents(id TEXT PRIMARY KEY, credits INTEGER, revoked INTEGER DEFAULT 0);
  CREATE TABLE orders(net INTEGER, publisher TEXT, ref TEXT, units INTEGER,
    origin TEXT, handler TEXT, state TEXT DEFAULT 'pending', receipt TEXT,
    charged INTEGER, PRIMARY KEY(net,publisher,ref));
  """)

    def create(self, name, units):
        with self.db:
            self.db.execute("INSERT INTO agents(id,credits) VALUES(?,?)", (name, units))
        return name

    def revoke(self, a):
        with self.db:
            self.db.execute("UPDATE agents SET revoked=1 WHERE id=?", (a,))
            self.db.execute(
                "UPDATE orders SET handler='owner' WHERE handler=? AND state='pending'",
                (a,),
            )

    def credits(self, a):
        return self.db.execute(
            "SELECT credits FROM agents WHERE id=?", (a,)
        ).fetchone()[0]

    def order(self, pin, ref):
        return self.db.execute(
            "SELECT * FROM orders WHERE net=? AND publisher=? AND ref=?",
            (pin["netuid"], pin["serviceHotkey"], ref),
        ).fetchone()

    def act(self, action, a, pin, ref, units=None, charged=None, receipt=None):
        if pin not in self.pins:
            return "INVALID_SERVICE"
        key = (pin["netuid"], pin["serviceHotkey"], ref)
        with self.db:
            row = self.order(pin, ref)
            agent = self.db.execute("SELECT * FROM agents WHERE id=?", (a,)).fetchone()
            if not agent or agent["revoked"]:
                return "DENY_REVOKED"
            if action == "reserve":
                if row:
                    return (
                        "REPLAY"
                        if (row["origin"], row["units"]) == (a, units)
                        else "DENY_DUPLICATE"
                    )
                if not isinstance(units, int) or units <= 0 or units > agent["credits"]:
                    return "DENY_LIMIT"
                self.db.execute(
                    "UPDATE agents SET credits=credits-? WHERE id=?", (units, a)
                )
                self.db.execute(
                    "INSERT INTO orders(net,publisher,ref,units,origin,handler) VALUES(?,?,?,?,?,?)",
                    (*key, units, a, a),
                )
                return "ALLOW"
            if not row or row["state"] != "pending":
                return "NOT_PENDING"
            where = " WHERE net=? AND publisher=? AND ref=?"
            if action == "transfer":
                if row["handler"] != "owner":
                    return "REVOKE_FIRST"
                self.db.execute("UPDATE orders SET handler=?" + where, (a, *key))
                return "OK"
            if row["handler"] != a:
                return "INVALID_ACTION"
            if action == "receipt":
                if row["receipt"] or charged not in (0, row["units"]):
                    return "INVALID_RECEIPT"
                rid = str(uuid4())
                self.db.execute(
                    "UPDATE orders SET receipt=?, charged=?" + where,
                    (rid, charged, *key),
                )
                return rid
            if action not in ("settled", "released"):
                return "INVALID_ACTION"
            if (
                not receipt
                or row["receipt"] != receipt
                or row["charged"] != (0 if action == "released" else row["units"])
            ):
                return "RECEIPT_REQUIRED"
            self.db.execute("UPDATE orders SET state=?" + where, (action, *key))
            if action == "released":
                self.db.execute(
                    "UPDATE agents SET credits=credits+? WHERE id=?",
                    (row["units"], row["origin"]),
                )
            return "OK"

    def status(self, pin, ref):
        o = self.order(pin, ref)
        return o["handler"], o["state"]
