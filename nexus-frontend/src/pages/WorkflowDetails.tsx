import React from 'react';
import { useParams, Link } from 'react-router-dom';
import MissionControl from '../components/ui/MissionControl';
import { ArrowLeft } from 'lucide-react';

export default function WorkflowDetails() {
  const { id } = useParams<{ id: string }>();

  if (!id) return <div>Missing Workflow ID</div>;

  return (
    <div className="fade-in max-w-5xl mx-auto" style={{ padding: 20 }}>
      <div className="mb-6 flex items-center gap-4">
        <Link to="/" className="btn-icon" title="Back to Dashboard">
          <ArrowLeft size={20} />
        </Link>
        <h1 className="text-2xl font-bold">Workflow Execution</h1>
      </div>

      <MissionControl workflowId={id} />
    </div>
  );
}
