"""PINs must fit the six ASCII digits accepted by the real game menu."""
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

from blacksouls_vr_coop import server, world_server


class PinTests(unittest.TestCase):
    def test_coop_config_keeps_enterable_pins_and_replaces_other_shapes(self):
        args = SimpleNamespace(port=None, pin='000123', host_pin='654321', max_players=None,
                               guest_boss=False, no_save=True)
        with tempfile.TemporaryDirectory() as folder, patch.object(server, 'CONFIG_PATH', str(Path(folder) / 'settings.json')), \
                patch.object(server, 'say'), patch.object(server.secrets, 'randbelow', return_value=456):
            cfg = server.load_config(args)
            self.assertEqual((cfg['pin'], cfg['hostPin']), ('000123', '654321'))
            for value in ['1234', '1234567', '１２３４５６', '12345x']:
                with self.subTest(value=value):
                    args.pin = value
                    self.assertEqual(server.load_config(args)['pin'], '000456')
            self.assertEqual(list(Path(folder).iterdir()), [], 'read-only config validation writes nothing')

    def test_world_join_pin_is_six_digits_while_admin_pin_stays_twelve(self):
        args = SimpleNamespace(port=None, pin='012345', admin_pin='123456789012', max_players=None)
        with tempfile.TemporaryDirectory() as folder, patch.object(world_server, 'say'), \
                patch.object(world_server.secrets, 'randbelow', return_value=456):
            path = str(Path(folder) / 'world.json')
            cfg = world_server.load_config(args, path)
            self.assertEqual(cfg['pin'], '012345')
            self.assertEqual(cfg['adminPin'], '123456789012')
            for value in ['1234', '1234567', '１２３４５６']:
                with self.subTest(value=value):
                    args.pin = value
                    self.assertEqual(world_server.load_config(args, path)['pin'], '000456')
