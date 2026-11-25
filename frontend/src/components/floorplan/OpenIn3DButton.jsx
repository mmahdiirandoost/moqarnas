import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Box } from 'lucide-react';
import { interior3dAPI } from '../../services/api';
import { Button } from '../ui';
import { homeFromFloorPlan, stripLinks } from '../interior3d/plan';
import { firstError } from '../studio3d/format';

/** turns a floor plan (rooms + doors + windows) into a connected 3D home and opens it in the interior designer */
export default function OpenIn3DButton({ plan, name, summary = '', size = 'sm' }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const open = async () => {
    const { rooms, connections } = homeFromFloorPlan(plan || {});
    if (!rooms.length) { toast.error('This plan has no rooms large enough to build in 3D.'); return; }
    setBusy(true);
    try {
      const { data } = await interior3dAPI.create({
        name: (name || 'Floor plan home').slice(0, 200), rooms: stripLinks(rooms), connections,
        brief: { source: 'floor_plan', summary: summary.slice(0, 2000) },
      });
      toast.success(`${rooms.length} rooms built in 3D — finish and furnish them, then price the selections.`);
      navigate(`/room-designer/${data.id}`);
    } catch (err) {
      toast.error(firstError(err));
    } finally { setBusy(false); }
  };
  return <Button size={size} onClick={open} loading={busy}><Box size={13} /> Open in 3D designer</Button>;
}
