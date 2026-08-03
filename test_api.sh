TOKEN=$(docker exec nexus-backend node -e "const jwt = require('jsonwebtoken'); console.log(jwt.sign({ id: 'dev-test', email: 'admin@nexus.local' }, process.env.JWT_SECRET || 'nexus-secret-key-for-dev', { expiresIn: '1h' }));")
echo "=== GET /executions ==="
curl -s http://localhost:4000/api/executions --cookie "token=$TOKEN" | jq .
echo "=== GET /executions/60b4cf84-4965-4049-a450-357ab31633a3 ==="
curl -s http://localhost:4000/api/executions/60b4cf84-4965-4049-a450-357ab31633a3 --cookie "token=$TOKEN" | jq .
