"""On a disposable local chain only. No saved wallet or external endpoints."""

import asyncio
import secrets
from decimal import Decimal
from types import SimpleNamespace

import bittensor as bt
from bittensor import calls, storage
from bittensor.sp_core import CRYPTO_SR25519, Keypair


def dev(k):
    return Keypair.create_from_uri("//" + k, CRYPTO_SR25519)


alice = dev("Alice")


def wallet(k):
    return SimpleNamespace(coldkey=alice, coldkeypub=alice, hotkey=dev(k))


publisher = wallet("Bob")
old = wallet("Lab" + secrets.token_hex(8))
legacy = old.hotkey.ss58_address
service = publisher.hotkey.ss58_address
S = storage.SubtensorModule
A = calls.AdminUtils
T = calls.SubtensorModule


async def migrate(destination, sign):
    c = bt.Client("ws://127.0.0.1:19544", fallback_endpoints=[], archive_endpoints=[])
    async with c:
        if (
            await c._substrate.chain_type() != "Local"
            or await c.query(storage.Sudo.Key) != alice.ss58_address
        ):
            raise RuntimeError("Run only against the disposable Alice localnet")

        async def send(call, w=publisher):
            if isinstance(call, bt.calls.Call):
                r = await c.submit_call(call, w, wait_for_finalization=False)
            else:
                r = await c.execute(call, w, wait_for_finalization=False)
            print(
                getattr(call, "function", type(call).__name__),
                r.success,
                r.extrinsic_id,
                r.message[:180],
                flush=True,
            )
            if not r.success:
                raise RuntimeError(r.message)
            return r

        async def admin(call):
            for attempt in range(6):
                try:
                    await send(calls.Sudo.sudo(await c._substrate.compose(call)))
                    return
                except RuntimeError as e:
                    if "protected weights window" not in str(e) or attempt == 5:
                        raise
                    await asyncio.sleep(1.25)

        print(
            "Localnet",
            await c.block(),
            await c._substrate.spec_version(),
            await c.is_fast_blocks(),
        )
        nets = await c.query_map(S.SubnetOwner)
        n = None
        for net, a in nets:
            if (
                a == alice.ss58_address
                and int(net) > 0
                and await c.query(S.SubnetOwnerHotkey, [int(net)]) == service
            ):
                n = int(net)
        if n is None:
            await send(bt.RegisterSubnet(service))
            n = max(
                int(i)
                for i, k in await c.query_map(S.SubnetOwner)
                if k == alice.ss58_address
            )
        tempo = await c.query(S.Tempo, [n])
        window = await c.query(S.AdminFreezeWindow)
        print("netuid,tempo,window", n, tempo, window)
        if window >= tempo:
            await admin(A.sudo_set_admin_freeze_window(1))
        if not await c.query(S.SubtokenEnabled, [n]):
            await admin(A.sudo_set_subtoken_enabled(n, True))
        if not await c.query(S.GammaEnabled):
            await admin(A.sudo_set_gamma_enabled(True))
        if not await c.query(S.SubnetGammaEnabled, [n]):
            await admin(A.sudo_set_subnet_gamma_enabled(n, True))
        if await c.query(S.TaoUsdPriceOracle) != alice.ss58_address:
            await admin(A.sudo_set_tao_usd_price_oracle(alice.ss58_address))
        await send(T.feed_tao_usd_price(100 * 10**9))
        if not await c.query(S.Services, [n, service]):
            await send(
                bt.SetService(n, "https://sandbox.invalid/services.json", service)
            )

        async def spent(k, block=None):
            return Decimal(await c.gamma.gamma_spent(n, service, k, block=block))

        await send(bt.MintGamma(n, legacy, 1))
        old_call = T.spend_gamma(service, n, 100000000)
        before = await c.submit_call(
            old_call, old, signer="hotkey", wait_for_finalization=True
        )
        assert before.success and await spent(legacy) == Decimal("0.1"), before.message
        print("original spend", before.extrinsic_id)
        amount = (await c.gamma.gamma_deposit(n, legacy))["balance_gamma"]
        result = await c.execute(
            bt.MoveGamma(n, legacy, destination, "all"),
            publisher,
            wait_for_finalization=True,
        )
        assert result.success, result.message
        print("move", amount, result.extrinsic_id)
        assert await c.gamma.gamma_deposit(n, legacy) is None
        assert (await c.gamma.gamma_deposit(n, destination))["balance_gamma"] == amount
        rejected = await c.submit_call(
            old_call, old, signer="hotkey", wait_for_finalization=True
        )
        assert not rejected.success and await spent(legacy) == Decimal("0.1")
        print("identical old call rejected", rejected.message)
        # Same payment call, signed with the ephemeral gateway key in another process.
        unsigned = await c.prepare_call(old_call, address=destination)
        signature = sign(bytes(unsigned.payload))
        result = await c.submit_signature(
            unsigned, signature, wait_for_finalization=True
        )
        assert result.success, result.message
        block = await c.finalized_block()
        assert await c.gamma.gamma_deposit(n, legacy, block=block) is None
        assert (
            await spent(legacy, block)
            == await spent(destination, block)
            == Decimal("0.1")
        )
        balance = await c.gamma.gamma_deposit(n, destination, block=block)
        assert Decimal(balance["balance_gamma"]) == Decimal(amount) - Decimal("0.1")
        print(
            "gateway spend",
            result.extrinsic_id,
            "finalized",
            block,
            "balance",
            balance["balance_gamma"],
        )
        return service
