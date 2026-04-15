import agent
print(f"Attributes in agent: {[x for x in dir(agent) if not x.startswith('_')]}")
print(f"Has run_agent: {hasattr(agent, 'run_agent')}")
print(f"Has build_agent: {hasattr(agent, 'build_agent')}")
print(f"Has agent: {hasattr(agent, 'agent')}")
