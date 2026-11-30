"""Correct residence map pins, addresses and two names after checking every one

Checked in Nov 2026 against each operator's own map links and address pages,
OpenStreetMap buildings and house numbers, Anvil Property's building data and UJ's
accredited accommodation list. Many seeded pins were street midpoints shared by
several residences (all five Juta Street residences sat on one point), and some
addresses were wrong: Amani House is 49 Jorissen Street (the old Devonshire Hotel on
the Melle corner), not 40, so it showed as closer to Wits than 56 Jorissen.

Only seeded values change. Pins an admin placed (geo_precision 'exact') are kept; an
address changes only while it still matches the old seeded address, and a name only
while it still matches the old seeded name and the new name is free.

Revision ID: e9f0a1b2c3d4
Revises: d8e9f0a1b2c3
Create Date: 2026-11-29 00:00:00.000000

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = 'e9f0a1b2c3d4'
down_revision = 'd8e9f0a1b2c3'
branch_labels = None
depends_on = None

property_table = sa.table(
    'property',
    sa.column('id', sa.Integer),
    sa.column('name', sa.String),
    sa.column('address', sa.String),
    sa.column('latitude', sa.Float),
    sa.column('longitude', sa.Float),
    sa.column('geo_precision', sa.String),
)

# (seeded name, corrected name, old address, corrected address, latitude, longitude, precision)
# None means "unchanged". Mirrors backend/data/properties.json (a test keeps them in step).
CORRECTIONS = [
    ('Campus Central - Girton', None, None, None, -26.183155, 28.038343, 'building'),
    ('Thrive Living - Arteria', None, None, None, -26.177534, 28.047479, 'building'),
    ('Respublica - Yale Village', None, None, None, -26.184574, 28.026767, 'address'),
    ('CJ Students - Mill Junction', None, '123 Empire Road, Parktown, Johannesburg', '60 Carr Street, Newtown, Johannesburg', -26.200698, 28.027086, 'building'),
    ('CJ Students - YW Junction', None, None, None, -26.19316, 28.03995, 'street'),
    ('Student Digz - Argyle House', None, '4 Queens Road, Parktown, Johannesburg', 'De Korte Street, Braamfontein, Johannesburg', -26.192915, 28.04348, 'building'),
    ('Thrive Living - Apex Student', None, None, None, -26.193843, 28.028319, 'building'),
    ('Thrive Living - Crescent', None, None, None, -26.19408, 28.02993, 'building'),
    ('Thrive Living - Horizon Heights', None, None, None, -26.184834, 28.002849, 'building'),
    ('Thrive Living - Kingsway Place', None, None, None, -26.184342, 28.006628, 'building'),
    ('Thrive Living - Richmond Central', None, None, None, -26.183833, 28.003123, 'building'),
    ('Thrive Living - Richmond Corner', None, '52 Richmond Avenue, Auckland Park, Johannesburg', '56 Richmond Avenue, Auckland Park, Johannesburg', -26.184526, 28.00532, 'building'),
    ('South Point - Mvelelo', None, None, None, -26.1947, 28.0359, 'street'),
    ('South Point - Epozini House', 'South Point - 46 De Korte', None, None, -26.1942, 28.0321, 'street'),
    ('South Point - Geldenhuys House', None, None, None, -26.19272, 28.03478, 'street'),
    ('South Point - Diamond House', None, '33 Melle Street, Braamfontein, Johannesburg', '35 Melle Street, Braamfontein, Johannesburg', -26.1933, 28.0357, 'street'),
    ('South Point - Melridge House', None, 'Melridge Building, Stiemens Street, Braamfontein, Johannesburg', 'Corner Stiemens and Melle Street, Braamfontein, Johannesburg', -26.1918, 28.0354, 'building'),
    ('South Point - Norvic House', None, None, None, -26.1932, 28.0368, 'building'),
    ('South Point - Blackburn', None, None, None, -26.1941, 28.0356, 'street'),
    ('South Point - Van Der Stel Place', None, None, None, -26.1938, 28.0363, 'building'),
    ('South Point - Argon House', None, '89 Juta Street, Braamfontein, Johannesburg', '87 Juta Street, Braamfontein, Johannesburg', -26.1941, 28.0358, 'street'),
    ('South Point - K.S.I House', None, None, None, -26.1954, 28.0371, 'building'),
    ('South Point - Clifton Heights', None, None, None, -26.1937, 28.0368, 'building'),
    ('South Point - Phumelela House', None, '99 Simmons Street, Braamfontein, Johannesburg', '99 Simmonds Street, Braamfontein, Johannesburg', -26.194, 28.0381, 'street'),
    ('Campus Africa - 80 Jorissen', None, None, None, -26.193, 28.0352, 'street'),
    ('Campus Africa - Amani House', None, '40 Jorissen Street, Braamfontein, Johannesburg', '49 Jorissen Street, Braamfontein, Johannesburg', -26.192497, 28.035959, 'building'),
    ('Campus Africa - Braamlofts', None, None, None, -26.1945, 28.0374, 'street'),
    ('Campus Africa - Wynton Joy', None, None, None, -26.1962, 28.0521, 'street'),
    ('Units of Jorissen - Rise', None, None, None, -26.193469, 28.031771, 'address'),
    ('Nota Bene', None, None, None, -26.1949, 28.0326, 'street'),
    ('J-One', None, None, None, -26.196, 28.037148, 'building'),
    ('Born Free - The Verge 1', None, None, None, -26.1942, 28.0317, 'street'),
    ('Born Free - The Verge 2', None, None, None, -26.19373, 28.02953, 'street'),
    ('Thutong', None, None, None, -26.19373, 28.02953, 'street'),
    ('UGate Student Residence', None, None, None, -26.191709, 28.033799, 'street'),
    ('93 on Juta', None, None, None, -26.194, 28.0363, 'street'),
    ('95 on Juta', None, None, None, -26.194, 28.0366, 'street'),
    ('Student Digz - Baker House', None, None, None, -26.192859, 28.043167, 'building'),
    ('Student Digz - Skyways', None, None, None, -26.193239, 28.04291, 'building'),
    ('South Point - Relytant', 'South Point - Relyant', '136 Sivewright, New Doornfontein, Johannesburg', '136 Sivewright Avenue, New Doornfontein, Johannesburg', -26.1929, 28.0598, 'street'),
    ('Campus Africa - Dunvista Mansions', None, None, None, -26.192, 28.0504, 'street'),
    ('South Point - 66 De Korte', None, None, None, -26.194, 28.034, 'building'),
    ('Respublica - The Fields', None, None, None, -26.192875, 28.060659, 'building'),
    ('Urban Circle - The House That Stanley Built', None, None, None, -26.1849, 28.0186, 'street'),
    ('Urban Circle - W+A', None, None, None, -26.19895, 28.055645, 'street'),
    ('Urban Circle - Sovereign Heights', None, None, None, -26.201, 28.056, 'street'),
    ('Urban Circle - Eastside', None, None, None, -26.198997, 28.055213, 'street'),
    ('Urban Circle - Highbury House', None, None, None, -26.204681, 28.058979, 'address'),
]


def apply_corrections(bind):
    """Apply CORRECTIONS through a connection. Running it again changes nothing."""
    p = property_table
    for old_name, new_name, old_address, new_address, latitude, longitude, precision in CORRECTIONS:
        names = [old_name] + ([new_name] if new_name else [])
        # Pins: every seeded or geocoded pin moves; admin-placed ('exact') pins stay.
        bind.execute(
            p.update()
            .where(p.c.name.in_(names))
            .where(sa.or_(p.c.geo_precision.is_(None), p.c.geo_precision != 'exact'))
            .values(latitude=latitude, longitude=longitude, geo_precision=precision)
        )
        if new_address:
            bind.execute(
                p.update().where(p.c.name.in_(names)).where(p.c.address == old_address).values(address=new_address)
            )
        if new_name:
            taken = bind.execute(sa.select(p.c.id).where(p.c.name == new_name)).first()
            if taken is None:
                bind.execute(p.update().where(p.c.name == old_name).values(name=new_name))


def upgrade():
    apply_corrections(op.get_bind())


def downgrade():
    # Data-only migration: the old pins were wrong, so there is nothing worth restoring.
    pass
