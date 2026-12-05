"""Initial IFBA schema. Subsequent changes require a new revision."""
from alembic import op
from sqlalchemy import text
from backend.app.database import Base

revision = '0001'
down_revision = None
branch_labels = None
depends_on = None

def upgrade():
    Base.metadata.create_all(bind=op.get_bind())
    op.get_bind().execute(text("CREATE UNIQUE INDEX IF NOT EXISTS one_active_track ON tracked_itineraries(user_id, offer_id) WHERE status = 'active'"))

def downgrade():
    raise RuntimeError('Destructive downgrade is not supported. Restore a verified backup instead.')
